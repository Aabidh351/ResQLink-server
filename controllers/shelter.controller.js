
import { db } from "../config/db.js";
import { ObjectId } from "mongodb";

const shelters = db.collection("shelters");

// Add a new shelter
export async function createShelter(req, res) {
  try {
    const {
      name,
      address,
      latitude,
      longitude,
      totalCapacity,
    } = req.body;

    if (
      !name ||
      !address ||
      latitude === undefined ||
      longitude === undefined ||
      !Number.isInteger(totalCapacity) ||
      totalCapacity <= 0
    ) {
      return res.status(400).json({
        message: "Please provide valid shelter information.",
      });
    }

    const shelter = {
      name: name.trim(),
      address: address.trim(),

      location: {
        latitude: Number(latitude),
        longitude: Number(longitude),
      },

      totalCapacity,
      occupied: 0,
      reserved: 0,

      organizationId: req.user.id,

      verificationStatus: "pending",

      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await shelters.insertOne(shelter);

    return res.status(201).json({
      message: "Shelter submitted for verification.",
      shelter: {
        ...shelter,
        _id: result.insertedId,
        availableCapacity: totalCapacity,
      },
    });
  } catch (error) {
    console.error("Create shelter error:", error);

    return res.status(500).json({
      message: "Unable to create shelter.",
    });
  }
}

// Get verified shelters for citizens and volunteers
export async function getAvailableShelters(req, res) {
  try {
    const shelterList = await shelters
      .find({ verificationStatus: "verified" })
      .sort({ createdAt: -1 })
      .toArray();

    const result = shelterList.map((shelter) => ({
      ...shelter,
      availableCapacity:
        shelter.totalCapacity - shelter.occupied - shelter.reserved,
    }));

    return res.status(200).json(result);
  } catch (error) {
    console.error("Get shelters error:", error);

    return res.status(500).json({
      message: "Unable to retrieve shelters.",
    });
  }
}

// Get shelters managed by the logged-in organization
export async function getOrganizationShelters(req, res) {
  try {
    const shelterList = await shelters
      .find({ organizationId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    const result = shelterList.map((shelter) => ({
      ...shelter,
      availableCapacity:
        shelter.totalCapacity - shelter.occupied - shelter.reserved,
    }));

    return res.status(200).json(result);
  } catch (error) {
    console.error("Get organization shelters error:", error);

    return res.status(500).json({
      message: "Unable to retrieve your shelters.",
    });
  }
}


// Get shelters waiting for administrator verification

export async function getPendingShelters(req, res) {
  try {
    const pendingShelters = await shelters
      .find({ verificationStatus: "pending" })
      .sort({ createdAt: -1 })
      .toArray();

    const formattedShelters = pendingShelters.map((shelter) => ({
      ...shelter,
      availableCapacity:
        shelter.totalCapacity - shelter.occupied - (shelter.reserved || 0),
    }));

    return res.status(200).json(formattedShelters);
  } catch (error) {
    console.error("Get pending shelters error:", error);

    return res.status(500).json({
      message: "Unable to retrieve pending shelters.",
    });
  }
}


// Approve or reject a shelter
export async function reviewShelter(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid shelter ID.",
      });
    }

    if (!["verified", "rejected"].includes(status)) {
      return res.status(400).json({
        message: "Invalid verification status.",
      });
    }

    const result = await shelters.updateOne(
      {
        _id: new ObjectId(id),
        verificationStatus: "pending",
      },
      {
        $set: {
          verificationStatus: status,
          reviewedAt: new Date(),
          reviewedBy: req.user.id,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message: "Pending shelter not found.",
      });
    }

    return res.status(200).json({
      message:
        status === "verified"
          ? "Shelter verified successfully."
          : "Shelter rejected successfully.",
    });
  } catch (error) {
    console.error("Review shelter error:", error);

    return res.status(500).json({
      message: "Unable to review shelter.",
    });
  }
}
