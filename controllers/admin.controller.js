import { db } from "../config/db.js";
import { ObjectId } from "mongodb";

const ALLOWED_ROLES = [
  "citizen",
  "volunteer",
  "organization",
  "administrator",
];

export async function getAllUsers(req, res) {
  try {
    const query = req.query.q?.trim();
    const filter = {};

    if (query) {
      const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escapedQuery, "i");

      filter.$or = [
        { name: searchRegex },
        { email: searchRegex },
      ];
    }

    const users = await db
      .collection("user")
      .find(filter, {
        projection: {
          _id: 1,
          name: 1,
          email: 1,
          role: 1,
          image: 1,
          createdAt: 1,
        },
      })
      .sort({ createdAt: -1 })
      .toArray();

    res.json(
      users.map((user) => ({
        ...user,
        id: user._id.toString(),
        _id: undefined,
      }))
    );
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({ message: "Failed to load users." });
  }
}

export async function updateUserRole(req, res) {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!id || id === "undefined") {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({
        message: "Please provide a valid user role.",
      });
    }

    if (id === req.user.id) {
      return res.status(403).json({
        message: "You cannot change your own role.",
      });
    }

    const userIdQuery = ObjectId.isValid(id)
  ? { _id: { $in: [id, new ObjectId(id)] } }
  : { _id: id };

const result = await db.collection("user").updateOne(
  userIdQuery,
  {
    $set: {
      role,
      updatedAt: new Date(),
    },
  }
);

    if (result.matchedCount === 0) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    res.json({ message: "User role updated successfully." });
  } catch (error) {
    console.error("Update user role error:", error);
    res.status(500).json({
      message: "Failed to update user role.",
    });
  }
}
