
import "dotenv/config";

export async function uploadProfileImage(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please select an image.",
      });
    }

    if (!req.file.mimetype.startsWith("image/")) {
      return res.status(400).json({
        message: "Only image files are allowed.",
      });
    }

    const formData = new FormData();

    const imageBlob = new Blob([req.file.buffer], {
      type: req.file.mimetype,
    });

    formData.append("image", imageBlob, req.file.originalname);

    const uploadResponse = await fetch(
      `https://api.imgbb.com/1/upload?key=${process.env.IMGBB_API_KEY}`,
      {
        method: "POST",
        body: formData,
      }
    );

    const result = await uploadResponse.json();

    if (!uploadResponse.ok || !result.success) {
      console.error("ImgBB upload failed:", result);

      return res.status(500).json({
        message: "Unable to upload profile picture.",
      });
    }

    return res.status(200).json({
      message: "Profile picture uploaded successfully.",
      imageUrl: result.data.url,
    });
  } catch (error) {
    console.error("Profile image upload error:", error);

    return res.status(500).json({
      message: "Unable to upload profile picture.",
    });
  }
}
