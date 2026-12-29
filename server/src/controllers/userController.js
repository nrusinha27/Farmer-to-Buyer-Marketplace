import { User } from "../models/User.js";

// GET /api/users/me — returns the authenticated user's own profile (US-04).
export async function getMe(req, res) {
  return res.status(200).json({
    user: req.user.toSafeJSON(),
  });
}

// PATCH /api/users/me — updates only fields allowed for the user's role (US-04).
// email, role, passwordHash, averageRating, and ratingCount are NEVER accepted here.
export async function updateMe(req, res, next) {
  try {
    const allowedCommon = ["name", "phone", "locality"];
    const allowedByRole =
      req.user.role === "farmer"
        ? ["farmName", "bio"]
        : ["defaultAddress", "defaultPinCode"];

    const updates = {};

    for (const field of [...allowedCommon, ...allowedByRole]) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        const value = req.body[field];
        updates[field] =
          value === null || value === undefined ? "" : String(value).trim();
      }
    }

    // Nothing allowed to update — simply return the current safe user object.
    if (Object.keys(updates).length === 0) {
      return res.status(200).json({
        user: req.user.toSafeJSON(),
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );

    return res.status(200).json({
      user: updatedUser.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}
