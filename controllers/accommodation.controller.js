
import { db } from "../config/db.js";
import { ObjectId } from "mongodb";

const shelters = db.collection("shelters");
const accommodationRequests = db.collection("accommodationRequests");

// Citizen: submit an accommodation request
export async function createAccommodationRequest(req, res) {
  try {
    const {
      shelterId,
      numberOfPeople,
      requiredDate,
      additionalInformation,
    } = req.body;

    if (
      !ObjectId.isValid(shelterId) ||
      !Number.isInteger(numberOfPeople) ||
      numberOfPeople <= 0 ||
      typeof requiredDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(requiredDate)
    ) {
      return res.status(400).json({
        message: "Please provide valid accommodation request information.",
      });
    }

    // Validate the YYYY-MM-DD date without timezone conversion.
    const [year, month, day] = requiredDate.split("-").map(Number);

    const selectedDate = new Date(Date.UTC(year, month - 1, day));

    if (
      selectedDate.getUTCFullYear() !== year ||
      selectedDate.getUTCMonth() !== month - 1 ||
      selectedDate.getUTCDate() !== day
    ) {
      return res.status(400).json({
        message: "Please provide a valid required date.",
      });
    }

    // Get today's date using Bangladesh local time.
    const todayParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const today = `${todayParts.find((part) => part.type === "year").value}-${
      todayParts.find((part) => part.type === "month").value
    }-${
      todayParts.find((part) => part.type === "day").value
    }`;

    if (requiredDate < today) {
      return res.status(400).json({
        message: "Required date cannot be in the past.",
      });
    }

    const shelter = await shelters.findOne({
      _id: new ObjectId(shelterId),
      verificationStatus: "verified",
    });

    if (!shelter) {
      return res.status(404).json({
        message: "Verified shelter not found.",
      });
    }

    const request = {
      shelterId: new ObjectId(shelterId),
      citizenId: req.user.id,
      numberOfPeople,
      requiredDate,
      additionalInformation: additionalInformation?.trim() || "",
      status: "pending",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await accommodationRequests.insertOne(request);

    return res.status(201).json({
      message: "Accommodation request submitted successfully.",
      request: {
        ...request,
        _id: result.insertedId,
      },
    });
  } catch (error) {
    console.error("Create accommodation request error:", error);

    return res.status(500).json({
      message: "Unable to submit accommodation request.",
    });
  }
}

// Citizen: retrieve their accommodation requests
export async function getMyAccommodationRequests(req, res) {
  try {
    const requests = await accommodationRequests
      .aggregate([
        {
          $match: {
            citizenId: req.user.id,
          },
        },
        {
          $lookup: {
            from: "shelters",
            localField: "shelterId",
            foreignField: "_id",
            as: "shelter",
          },
        },
        {
          $unwind: {
            path: "$shelter",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $sort: {
            createdAt: -1,
          },
        },
        {
          $project: {
            "shelter._id": 1,
            "shelter.name": 1,
            "shelter.address": 1,
            shelterId: 1,
            citizenId: 1,
            numberOfPeople: 1,
            requiredDate: 1,
            additionalInformation: 1,
            status: 1,
            createdAt: 1,
            updatedAt: 1,
          },
        },
      ])
      .toArray();

    return res.status(200).json(requests);
  } catch (error) {
    console.error("Get accommodation requests error:", error);

    return res.status(500).json({
      message: "Unable to retrieve accommodation requests.",
    });
  }
}

// Organization: retrieve requests for its shelters
export async function getOrganizationAccommodationRequests(req, res) {
  try {
    // Find shelters belonging to the logged-in organization.
    const organizationShelters = await shelters
      .find({
        organizationId: req.user.id,
      })
      .project({ _id: 1 })
      .toArray();

    const shelterIds = organizationShelters.map(
      (shelter) => shelter._id
    );

    // Return an empty array if the organization has no shelters.
    if (shelterIds.length === 0) {
      return res.status(200).json([]);
    }

    // Get accommodation requests for the organization's shelters.
    const requests = await accommodationRequests
      .aggregate([
        {
          $match: {
            shelterId: { $in: shelterIds },
          },
        },
        {
          $lookup: {
            from: "shelters",
            localField: "shelterId",
            foreignField: "_id",
            as: "shelter",
          },
        },
        {
          $unwind: {
            path: "$shelter",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $lookup: {
            from: "user",
            let: {
              citizenId: "$citizenId",
            },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $eq: [
                      "$_id",
                      {
                        $convert: {
                          input: "$$citizenId",
                          to: "objectId",
                          onError: null,
                          onNull: null,
                        },
                      },
                    ],
                  },
                },
              },
              {
                $project: {
                  name: 1,
                  email: 1,
                  phone: 1,
                },
              },
            ],
            as: "citizen",
          },
        },
        {
          $unwind: {
            path: "$citizen",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $sort: {
            createdAt: -1,
          },
        },
      ])
      .toArray();

    return res.status(200).json(requests);
  } catch (error) {
    console.error(
      "Get organization accommodation requests error:",
      error
    );

    return res.status(500).json({
      message: "Unable to fetch accommodation requests.",
    });
  }
}

// Organization: accept or reject a request
export async function reviewAccommodationRequest(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid accommodation request ID.",
      });
    }

    if (!["accepted", "rejected"].includes(status)) {
      return res.status(400).json({
        message: "Status must be accepted or rejected.",
      });
    }

    const request = await accommodationRequests.findOne({
      _id: new ObjectId(id),
      status: "pending",
    });

    if (!request) {
      return res.status(404).json({
        message: "Pending accommodation request not found.",
      });
    }

    const shelter = await shelters.findOne({
      _id: request.shelterId,
      organizationId: req.user.id,
      verificationStatus: "verified",
    });

    if (!shelter) {
      return res.status(403).json({
        message: "You are not authorized to manage this request.",
      });
    }

    const result = await accommodationRequests.updateOne(
      {
        _id: request._id,
        status: "pending",
      },
      {
        $set: {
          status,
          reviewedAt: new Date(),
          reviewedBy: req.user.id,
          updatedAt: new Date(),
        },
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(409).json({
        message: "This request has already been reviewed.",
      });
    }

    // Reserve capacity only after accepting the request.
    if (status === "accepted") {
      const capacityResult = await shelters.updateOne(
        {
          _id: shelter._id,
          verificationStatus: "verified",
          $expr: {
            $gte: [
              {
                $subtract: [
                  "$totalCapacity",
                  {
                    $add: [
                      { $ifNull: ["$occupied", 0] },
                      { $ifNull: ["$reserved", 0] },
                    ],
                  },
                ],
              },
              request.numberOfPeople,
            ],
          },
        },
        {
          $inc: {
            reserved: request.numberOfPeople,
          },
          $set: {
            updatedAt: new Date(),
          },
        }
      );

      if (capacityResult.modifiedCount === 0) {
        await accommodationRequests.updateOne(
          {
            _id: request._id,
            status: "accepted",
          },
          {
            $set: {
              status: "pending",
              updatedAt: new Date(),
            },
            $unset: {
              reviewedAt: "",
              reviewedBy: "",
            },
          }
        );

        return res.status(409).json({
          message: "Not enough available shelter capacity.",
        });
      }
    }

    return res.status(200).json({
      message:
        status === "accepted"
          ? "Accommodation request accepted."
          : "Accommodation request rejected.",
    });
  } catch (error) {
    console.error("Review accommodation request error:", error);

    return res.status(500).json({
      message: "Unable to review accommodation request.",
    });
  }
}

// Organization: mark an accepted request as completed
export async function completeAccommodationRequest(req, res) {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid accommodation request ID.",
      });
    }

    const request = await accommodationRequests.findOne({
      _id: new ObjectId(id),
      status: "accepted",
    });

    if (!request) {
      return res.status(404).json({
        message: "Accepted accommodation request not found.",
      });
    }

    const shelter = await shelters.findOne({
      _id: request.shelterId,
      organizationId: req.user.id,
    });

    if (!shelter) {
      return res.status(403).json({
        message: "You are not authorized to manage this request.",
      });
    }

    const result = await accommodationRequests.updateOne(
      {
        _id: request._id,
        status: "accepted",
      },
      {
        $set: {
          status: "completed",
          completedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(409).json({
        message: "This request has already been updated.",
      });
    }

    const capacityResult = await shelters.updateOne(
      {
        _id: shelter._id,
        reserved: { $gte: request.numberOfPeople },
      },
      {
        $inc: {
          reserved: -request.numberOfPeople,
          occupied: request.numberOfPeople,
        },
        $set: {
          updatedAt: new Date(),
        },
      }
    );

    if (capacityResult.modifiedCount === 0) {
      await accommodationRequests.updateOne(
        {
          _id: request._id,
          status: "completed",
        },
        {
          $set: {
            status: "accepted",
            updatedAt: new Date(),
          },
          $unset: {
            completedAt: "",
          },
        }
      );

      return res.status(409).json({
        message: "Unable to update shelter capacity.",
      });
    }

    return res.status(200).json({
      message: "Accommodation request completed successfully.",
    });
  } catch (error) {
    console.error("Complete accommodation request error:", error);

    return res.status(500).json({
      message: "Unable to complete accommodation request.",
    });
  }
}


// Citizen: edit their own pending accommodation request

export async function updateMyAccommodationRequest(req, res) {
  try {
    const { id } = req.params;
    const {
      shelterId,
      numberOfPeople,
      requiredDate,
      additionalInformation,
    } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid accommodation request ID.",
      });
    }

    if (
      !ObjectId.isValid(shelterId) ||
      !Number.isInteger(numberOfPeople) ||
      numberOfPeople <= 0 ||
      typeof requiredDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(requiredDate) ||
      (additionalInformation !== undefined &&
        typeof additionalInformation !== "string")
    ) {
      return res.status(400).json({
        message: "Please provide valid accommodation request information.",
      });
    }

    // Validate the required date.
    const [year, month, day] = requiredDate.split("-").map(Number);
    const selectedDate = new Date(Date.UTC(year, month - 1, day));

    if (
      selectedDate.getUTCFullYear() !== year ||
      selectedDate.getUTCMonth() !== month - 1 ||
      selectedDate.getUTCDate() !== day
    ) {
      return res.status(400).json({
        message: "Please provide a valid required date.",
      });
    }

    // Get today's date using Bangladesh local time.
    const todayParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const today = `${todayParts.find((part) => part.type === "year").value}-${
      todayParts.find((part) => part.type === "month").value
    }-${
      todayParts.find((part) => part.type === "day").value
    }`;

    if (requiredDate < today) {
      return res.status(400).json({
        message: "Required date cannot be in the past.",
      });
    }

    // Find the citizen's own pending request.
    const existingRequest = await accommodationRequests.findOne({
      _id: new ObjectId(id),
      citizenId: req.user.id,
      status: "pending",
    });

    if (!existingRequest) {
      return res.status(404).json({
        message: "Pending accommodation request not found.",
      });
    }

    // Find the selected verified shelter.
    const shelter = await shelters.findOne({
      _id: new ObjectId(shelterId),
      verificationStatus: "verified",
    });

    if (!shelter) {
      return res.status(404).json({
        message: "Verified shelter not found.",
      });
    }

    const shelterChanged =
      !existingRequest.shelterId.equals(new ObjectId(shelterId));

    const peopleCountChanged =
      existingRequest.numberOfPeople !== numberOfPeople;

    // Check capacity when changing shelters or increasing demand.
    if (shelterChanged || peopleCountChanged) {
      const availableCapacity =
        shelter.totalCapacity -
        (shelter.occupied || 0) -
        (shelter.reserved || 0);

      if (numberOfPeople > availableCapacity) {
        return res.status(409).json({
          message: "Not enough available shelter capacity.",
        });
      }
    }

    // Update only if the request is still pending and belongs to the citizen.
    const result = await accommodationRequests.updateOne(
      {
        _id: new ObjectId(id),
        citizenId: req.user.id,
        status: "pending",
      },
      {
        $set: {
          shelterId: new ObjectId(shelterId),
          numberOfPeople,
          requiredDate,
          additionalInformation: additionalInformation?.trim() || "",
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(409).json({
        message: "This request is no longer available for editing.",
      });
    }

    return res.status(200).json({
      message: "Accommodation request updated successfully.",
    });
  } catch (error) {
    console.error("Update accommodation request error:", error);

    return res.status(500).json({
      message: "Unable to update accommodation request.",
    });
  }
}


// Citizen: delete their own pending accommodation request
export async function deleteMyAccommodationRequest(req, res) {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid accommodation request ID.",
      });
    }

    const result = await accommodationRequests.deleteOne({
      _id: new ObjectId(id),
      citizenId: req.user.id,
      status: "pending",
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        message: "Pending accommodation request not found.",
      });
    }

    return res.status(200).json({
      message: "Accommodation request deleted successfully.",
    });
  } catch (error) {
    console.error("Delete accommodation request error:", error);

    return res.status(500).json({
      message: "Unable to delete accommodation request.",
    });
  }
}
