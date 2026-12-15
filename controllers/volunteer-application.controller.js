
import { db } from "../config/db.js";
import { ObjectId } from "mongodb";

const applications = () => db.collection("volunteerApplications");

function getUserQuery(userId) {
  return ObjectId.isValid(userId)
    ? { _id: { $in: [userId, new ObjectId(userId)] } }
    : { _id: userId };
}

// Citizen: Submit volunteer application
export async function submitVolunteerApplication(req, res) {
  try {
    const { phone, skills, availability, experience, motivation } = req.body;

    if (
      !phone?.trim() ||
      !skills?.trim() ||
      !availability?.trim() ||
      !motivation?.trim()
    ) {
      return res.status(400).json({
        message: "Please complete all required fields.",
      });
    }

    const user = await db.collection("user").findOne(
      getUserQuery(req.user.id)
    );

    if (!user || user.role !== "citizen") {
      return res.status(403).json({
        message: "Only citizens can apply to become volunteers.",
      });
    }

    const existingApplication = await applications().findOne({
      userId: req.user.id,
      status: "pending",
    });

    if (existingApplication) {
      return res.status(400).json({
        message: "You already have a pending volunteer application.",
      });
    }

    const organizationApplication = await db
      .collection("organizationApplications")
      .findOne({
        userId: req.user.id,
        status: "pending",
      });

    if (organizationApplication) {
      return res.status(400).json({
        message: "You already have a pending organization application.",
      });
    }

    const application = {
      userId: req.user.id,
      name: user.name || "",
      email: user.email || "",
      phone: phone.trim(),
      skills: skills.trim(),
      availability: availability.trim(),
      experience: experience?.trim() || "",
      motivation: motivation.trim(),
      status: "pending",
      rejectionReason: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await applications().insertOne(application);

    return res.status(201).json({
      message: "Volunteer application submitted successfully.",
      application: {
        ...application,
        id: result.insertedId.toString(),
      },
    });
  } catch (error) {
    console.error("Submit volunteer application error:", error);

    return res.status(500).json({
      message: "Unable to submit volunteer application.",
    });
  }
}

// Citizen: Get own application
export async function getMyVolunteerApplication(req, res) {
  try {
    const application = await applications().findOne(
      { userId: req.user.id },
      { sort: { createdAt: -1 } }
    );

    if (!application) {
      return res.status(200).json(null);
    }

    return res.status(200).json({
      ...application,
      id: application._id.toString(),
      _id: undefined,
    });
  } catch (error) {
    console.error("Get volunteer application error:", error);

    return res.status(500).json({
      message: "Unable to retrieve volunteer application.",
    });
  }
}

// Citizen: Update pending application
export async function updateVolunteerApplication(req, res) {
  try {
    const { id } = req.params;
    const { phone, skills, availability, experience, motivation } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid application ID.",
      });
    }

    if (
      !phone?.trim() ||
      !skills?.trim() ||
      !availability?.trim() ||
      !motivation?.trim()
    ) {
      return res.status(400).json({
        message: "Please complete all required fields.",
      });
    }

    const result = await applications().updateOne(
      {
        _id: new ObjectId(id),
        userId: req.user.id,
        status: "pending",
      },
      {
        $set: {
          phone: phone.trim(),
          skills: skills.trim(),
          availability: availability.trim(),
          experience: experience?.trim() || "",
          motivation: motivation.trim(),
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message: "Pending volunteer application not found.",
      });
    }

    return res.status(200).json({
      message: "Volunteer application updated successfully.",
    });
  } catch (error) {
    console.error("Update volunteer application error:", error);

    return res.status(500).json({
      message: "Unable to update volunteer application.",
    });
  }
}

// Citizen: Permanently delete pending application
export async function deleteVolunteerApplication(req, res) {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid application ID.",
      });
    }

    const result = await applications().deleteOne({
      _id: new ObjectId(id),
      userId: req.user.id,
      status: "pending",
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        message: "Pending volunteer application not found.",
      });
    }

    return res.status(200).json({
      message: "Volunteer application deleted successfully.",
    });
  } catch (error) {
    console.error("Delete volunteer application error:", error);

    return res.status(500).json({
      message: "Unable to delete volunteer application.",
    });
  }
}

// Administrator: Get pending applications
export async function getPendingVolunteerApplications(req, res) {
  try {
    const pendingApplications = await applications()
      .find({ status: "pending" })
      .sort({ createdAt: -1 })
      .toArray();

    const formattedApplications = pendingApplications.map((application) => ({
      ...application,
      id: application._id.toString(),
      _id: undefined,
    }));

    return res.status(200).json(formattedApplications);
  } catch (error) {
    console.error("Get pending volunteer applications error:", error);

    return res.status(500).json({
      message: "Unable to retrieve volunteer applications.",
    });
  }
}

// Administrator: Approve or reject application
export async function reviewVolunteerApplication(req, res) {
  let applicationId;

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
        message: "Invalid application status.",
      });
    }

    if (status === "rejected" && !rejectionReason?.trim()) {
      return res.status(400).json({
        message: "Please provide a rejection reason.",
      });
    }

    applicationId = new ObjectId(id);

    // Claim the application so it cannot be reviewed twice
    const application = await applications().findOneAndUpdate(
      {
        _id: applicationId,
        status: "pending",
      },
      {
        $set: {
          status: "processing",
          updatedAt: new Date(),
        },
      },
      { returnDocument: "before" }
    );

    if (!application) {
      return res.status(404).json({
        message: "Pending volunteer application not found or already being reviewed.",
      });
    }

    if (status === "approved") {
      const userResult = await db.collection("user").updateOne(
        {
          ...getUserQuery(application.userId),
          role: "citizen",
        },
        {
          $set: {
            role: "volunteer",
            updatedAt: new Date(),
          },
        }
      );

      if (userResult.modifiedCount === 0) {
        await applications().updateOne(
          { _id: applicationId, status: "processing" },
          {
            $set: {
              status: "pending",
              updatedAt: new Date(),
            },
          }
        );

        return res.status(400).json({
          message: "The applicant is no longer eligible for volunteer approval.",
        });
      }
    }

    await applications().updateOne(
      { _id: applicationId, status: "processing" },
      {
        $set: {
          status,
          rejectionReason:
            status === "rejected" ? rejectionReason.trim() : "",
          reviewedAt: new Date(),
          reviewedBy: req.user.id,
          updatedAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      message: `Volunteer application ${status} successfully.`,
    });
  } catch (error) {
    // Restore the application if the review operation fails
    if (applicationId) {
      await applications().updateOne(
        { _id: applicationId, status: "processing" },
        {
          $set: {
            status: "pending",
            updatedAt: new Date(),
          },
        }
      ).catch((rollbackError) => {
        console.error("Application rollback error:", rollbackError);
      });
    }

    console.error("Review volunteer application error:", error);

    return res.status(500).json({
      message: "Unable to review volunteer application.",
    });
  }
}


