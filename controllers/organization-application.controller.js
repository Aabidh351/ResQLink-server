
import { db } from "../config/db.js";
import { ObjectId } from "mongodb";

export async function submitApplication(req, res) {
  try {
    const {
      organizationName,
      organizationType,
      registrationNumber,
      contactPerson,
      contactPhone,
      address,
      description,
    } = req.body;

    if (
      !organizationName?.trim() ||
      !organizationType?.trim() ||
      !contactPerson?.trim() ||
      !contactPhone?.trim() ||
      !address?.trim() ||
      !description?.trim()
    ) {
      return res.status(400).json({
        message: "Please complete all required fields.",
      });
    }

    const collection = db.collection("organizationApplications");

    const existingApplication = await collection.findOne({
      userId: req.user.id,
      status: "pending",
    });

    if (existingApplication) {
      return res.status(409).json({
        message: "You already have a pending application.",
      });
    }

    const application = {
      userId: req.user.id,
      organizationName: organizationName.trim(),
      organizationType: organizationType.trim(),
      registrationNumber: registrationNumber?.trim() || "",
      contactPerson: contactPerson.trim(),
      contactPhone: contactPhone.trim(),
      address: address.trim(),
      description: description.trim(),
      status: "pending",
      rejectionReason: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await collection.insertOne(application);

    res.status(201).json({
      message: "Organization application submitted successfully.",
      application: {
        ...application,
        id: result.insertedId.toString(),
      },
    });
  } catch (error) {
    console.error("Submit organization application error:", error);
    res.status(500).json({
      message: "Failed to submit application.",
    });
  }
}

export async function getMyApplication(req, res) {
  try {
    const application = await db
      .collection("organizationApplications")
      .findOne(
        { userId: req.user.id },
        { sort: { createdAt: -1 } }
      );

    if (!application) {
      return res.json(null);
    }

    res.json({
      ...application,
      id: application._id.toString(),
      _id: undefined,
    });
  } catch (error) {
    console.error("Get my application error:", error);
    res.status(500).json({
      message: "Failed to load application.",
    });
  }
}

export async function getPendingApplications(req, res) {
  try {
    const applications = await db
      .collection("organizationApplications")
      .find({ status: "pending" })
      .sort({ createdAt: -1 })
      .toArray();

    res.json(
      applications.map((application) => ({
        ...application,
        id: application._id.toString(),
        _id: undefined,
      }))
    );
  } catch (error) {
    console.error("Get pending applications error:", error);
    res.status(500).json({
      message: "Failed to load applications.",
    });
  }
}

export async function reviewApplication(req, res) {
  try {
    const { id } = req.params;
    const { status, rejectionReason } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid application ID.",
      });
    }

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({
        message: "Invalid review status.",
      });
    }

    if (status === "rejected" && !rejectionReason?.trim()) {
      return res.status(400).json({
        message: "Please provide a rejection reason.",
      });
    }

    const applications = db.collection("organizationApplications");
    const application = await applications.findOne({
      _id: new ObjectId(id),
      status: "pending",
    });

    if (!application) {
      return res.status(404).json({
        message: "Pending application not found.",
      });
    }

    if (status === "approved") {
      const userIdQuery = ObjectId.isValid(application.userId)
        ? {
            _id: {
              $in: [application.userId, new ObjectId(application.userId)],
            },
          }
        : { _id: application.userId };

      const userResult = await db.collection("user").updateOne(
        { ...userIdQuery, role: "citizen" },
        {
          $set: {
            role: "organization",
            updatedAt: new Date(),
          },
        }
      );

      if (userResult.matchedCount === 0) {
        return res.status(409).json({
          message: "Applicant is no longer eligible for organization approval.",
        });
      }
    }

    const result = await applications.updateOne(
      {
        _id: new ObjectId(id),
        status: "pending",
      },
      {
        $set: {
          status,
          rejectionReason:
            status === "rejected" ? rejectionReason.trim() : "",
          reviewedBy: req.user.id,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(409).json({
        message: "This application has already been reviewed.",
      });
    }

    res.json({
      message: `Application ${status} successfully.`,
    });
  } catch (error) {
    console.error("Review organization application error:", error);
    res.status(500).json({
      message: "Failed to review application.",
    });
  }
}

export async function updateApplication(req, res) {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid application ID." });
    }

    const {
      organizationName,
      organizationType,
      registrationNumber,
      contactPerson,
      contactPhone,
      address,
      description,
    } = req.body;

    if (
      !organizationName?.trim() ||
      !organizationType?.trim() ||
      !contactPerson?.trim() ||
      !contactPhone?.trim() ||
      !address?.trim() ||
      !description?.trim()
    ) {
      return res.status(400).json({
        message: "Please complete all required fields.",
      });
    }

    const result = await db.collection("organizationApplications").updateOne(
      {
        _id: new ObjectId(id),
        userId: req.user.id,
        status: "pending",
      },
      {
        $set: {
          organizationName: organizationName.trim(),
          organizationType: organizationType.trim(),
          registrationNumber: registrationNumber?.trim() || "",
          contactPerson: contactPerson.trim(),
          contactPhone: contactPhone.trim(),
          address: address.trim(),
          description: description.trim(),
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message: "Pending application not found.",
      });
    }

    res.json({ message: "Application updated successfully." });
  } catch (error) {
    console.error("Update organization application error:", error);
    res.status(500).json({
      message: "Failed to update application.",
    });
  }
}

export async function cancelApplication(req, res) {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid application ID." });
    }

    const result = await db.collection("organizationApplications").updateOne(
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
        message: "Pending application not found.",
      });
    }

    res.json({ message: "Application cancelled successfully." });
  } catch (error) {
    console.error("Cancel organization application error:", error);
    res.status(500).json({
      message: "Failed to cancel application.",
    });
  }
}

