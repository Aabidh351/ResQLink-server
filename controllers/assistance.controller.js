
import { db } from "../config/db.js";
import { ObjectId } from "mongodb";

export async function createAssistanceRequest(req, res) {
  try {
    const { type, description, location, peopleCount } = req.body;

    if (
      !type?.trim() ||
      !description?.trim() ||
      !location?.trim() ||
      peopleCount === undefined
    ) {
      return res.status(400).json({
        message: "Please provide all required information.",
      });
    }

    const count = Number(peopleCount);

    if (!Number.isInteger(count) || count < 1) {
      return res.status(400).json({
        message: "Number of people must be a positive whole number.",
      });
    }

    const assistanceRequest = {
      userId: req.user.id,
      requester: {
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone || null,
      },
      type: type.trim(),
      description: description.trim(),
      location: location.trim(),
      peopleCount: count,

      // Organization and volunteer assignment
      organizationId: null,
      assignedVolunteerId: null,
      assignedVolunteerName: null,
      assignedAt: null,

      status: "pending",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db
      .collection("assistanceRequests")
      .insertOne(assistanceRequest);

    return res.status(201).json({
      message: "Assistance request submitted successfully.",
      request: {
        _id: result.insertedId,
        ...assistanceRequest,
      },
    });
  } catch (error) {
    console.error("Create assistance request error:", error);

    return res.status(500).json({
      message: "Unable to submit assistance request.",
    });
  }
}

export async function getMyAssistanceRequests(req, res) {
  try {
    const requests = await db
      .collection("assistanceRequests")
      .find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({ requests });
  } catch (error) {
    console.error("Get assistance requests error:", error);

    return res.status(500).json({
      message: "Unable to retrieve assistance requests.",
    });
  }
}

export async function cancelAssistanceRequest(req, res) {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid request ID.",
      });
    }

    const result = await db.collection("assistanceRequests").updateOne(
      {
        _id: new ObjectId(id),
        userId: req.user.id,
        status: "pending",
      },
      {
        $set: {
          status: "cancelled",
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message: "Request not found or can no longer be cancelled.",
      });
    }

    return res.status(200).json({
      message: "Assistance request cancelled successfully.",
    });
  } catch (error) {
    console.error("Cancel assistance request error:", error);

    return res.status(500).json({
      message: "Unable to cancel assistance request.",
    });
  }
}

export async function getAssistanceRequestById(req, res) {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid request ID.",
      });
    }

    const request = await db.collection("assistanceRequests").findOne({
      _id: new ObjectId(id),
      userId: req.user.id,
    });

    if (!request) {
      return res.status(404).json({
        message: "Assistance request not found.",
      });
    }

    return res.status(200).json({ request });
  } catch (error) {
    console.error("Get assistance request error:", error);

    return res.status(500).json({
      message: "Unable to retrieve assistance request.",
    });
  }
}

export async function updateAssistanceRequest(req, res) {
  try {
    const { id } = req.params;
    const { description, location, peopleCount } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid request ID.",
      });
    }

    if (
      !description?.trim() ||
      !location?.trim() ||
      peopleCount === undefined
    ) {
      return res.status(400).json({
        message: "Please provide all required information.",
      });
    }

    const count = Number(peopleCount);

    if (!Number.isInteger(count) || count < 1) {
      return res.status(400).json({
        message: "Number of people must be a positive whole number.",
      });
    }

    const result = await db.collection("assistanceRequests").updateOne(
      {
        _id: new ObjectId(id),
        userId: req.user.id,
        status: "pending",
      },
      {
        $set: {
          description: description.trim(),
          location: location.trim(),
          peopleCount: count,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message: "Request not found or can no longer be edited.",
      });
    }

    return res.status(200).json({
      message: "Assistance request updated successfully.",
    });
  } catch (error) {
    console.error("Update assistance request error:", error);

    return res.status(500).json({
      message: "Unable to update assistance request.",
    });
  }
}


export async function getIncomingAssistanceRequests(req, res) {
  try {
    const requests = await db
      .collection("assistanceRequests")
      .find({
        $or: [
          { status: "pending" },
          {
            organizationId: req.user.id,
            status: {
              $in: ["accepted", "in-progress", "completed"],
            },
          },
        ],
      })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({ requests });
  } catch (error) {
    console.error("Get incoming assistance requests error:", error);

    return res.status(500).json({
      message: "Unable to retrieve incoming assistance requests.",
    });
  }
}

export async function updateAssistanceRequestStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid request ID.",
      });
    }

    const allowedTransitions = {
      accepted: "pending",
      rejected: "pending",
    };

    const previousStatus = allowedTransitions[status];

    if (!previousStatus) {
      return res.status(400).json({
        message: "Invalid request status.",
      });
    }

    // Pending requests can be claimed by an organization.
    // Later status changes are restricted to the owning organization.
    const filter = {
      _id: new ObjectId(id),
      status: previousStatus,
    };

    if (status === "accepted" || status === "rejected") {
      filter.organizationId = null;
    } else {
      filter.organizationId = req.user.id;
    }

    const updateFields = {
      status,
      updatedAt: new Date(),
    };

    if (status === "accepted" || status === "rejected") {
      updateFields.organizationId = req.user.id;
    }

    const result = await db.collection("assistanceRequests").updateOne(
      filter,
      {
        $set: updateFields,
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message:
          "Request not found, already claimed, or status transition not allowed.",
      });
    }

    return res.status(200).json({
      message: `Request marked as ${status} successfully.`,
    });
  } catch (error) {
    console.error("Update assistance request status error:", error);

    return res.status(500).json({
      message: "Unable to update request status.",
    });
  }
}

export async function getOrganizationRequestHistory(req, res) {
  try {
    const requests = await db
      .collection("assistanceRequests")
      .find({
        organizationId: req.user.id,
        status: {
          $in: ["completed", "rejected"],
        },
      })
      .sort({ updatedAt: -1 })
      .toArray();

    return res.status(200).json({ requests });
  } catch (error) {
    console.error("Get organization request history error:", error);

    return res.status(500).json({
      message: "Unable to fetch request history.",
    });
  }
}


export async function getApprovedVolunteers(req, res) {
  try {
    const volunteers = await db
      .collection("user")
      .find(
        { role: "volunteer" },
        {
          projection: {
            name: 1,
            email: 1,
            phone: 1,
          },
        }
      )
      .toArray();

    return res.status(200).json({
      volunteers: volunteers.map((volunteer) => ({
        id: volunteer._id.toString(),
        name: volunteer.name,
        email: volunteer.email,
        phone: volunteer.phone || null,
      })),
    });
  } catch (error) {
    console.error("Get approved volunteers error:", error);

    return res.status(500).json({
      message: "Unable to retrieve volunteers.",
    });
  }
}

export async function assignVolunteerToRequest(req, res) {
  try {
    const { id, volunteerId } = req.params;

    if (!ObjectId.isValid(id) || !ObjectId.isValid(volunteerId)) {
      return res.status(400).json({
        message: "Invalid request or volunteer ID.",
      });
    }

    const volunteer = await db.collection("user").findOne({
      _id: new ObjectId(volunteerId),
      role: "volunteer",
    });

    if (!volunteer) {
      return res.status(404).json({
        message: "Approved volunteer not found.",
      });
    }

    const result = await db.collection("assistanceRequests").updateOne(
      {
        _id: new ObjectId(id),
        organizationId: req.user.id,
        status: "accepted",
        assignedVolunteerId: null,
      },
      {
        $set: {
          assignedVolunteerId: volunteer._id.toString(),
          assignedVolunteerName: volunteer.name,
          assignedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message:
          "Request not found, not owned by your organization, or already assigned.",
      });
    }

    return res.status(200).json({
      message: "Volunteer assigned successfully.",
    });
  } catch (error) {
    console.error("Assign volunteer error:", error);

    return res.status(500).json({
      message: "Unable to assign volunteer.",
    });
  }
}



export async function getMyVolunteerTasks(req, res) {
  try {
    const tasks = await db
      .collection("assistanceRequests")
      .find({
        assignedVolunteerId: req.user.id,
      })
      .sort({ assignedAt: -1 })
      .toArray();

    return res.status(200).json({ tasks });
  } catch (error) {
    console.error("Get volunteer tasks error:", error);

    return res.status(500).json({
      message: "Unable to retrieve assigned tasks.",
    });
  }
}

export async function updateVolunteerTaskStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid request ID.",
      });
    }

    const allowedTransitions = {
      "in-progress": "accepted",
      completed: "in-progress",
    };

    const previousStatus = allowedTransitions[status];

    if (!previousStatus) {
      return res.status(400).json({
        message: "Invalid task status.",
      });
    }

    const result = await db.collection("assistanceRequests").updateOne(
      {
        _id: new ObjectId(id),
        assignedVolunteerId: req.user.id,
        status: previousStatus,
      },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message:
          "Assigned task not found or status transition not allowed.",
      });
    }

    return res.status(200).json({
      message: `Task marked as ${status} successfully.`,
    });
  } catch (error) {
    console.error("Update volunteer task status error:", error);

    return res.status(500).json({
      message: "Unable to update task status.",
    });
  }
}
