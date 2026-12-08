
import mongoose, { Schema } from "mongoose";

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true
    },

    password: {
      type: String,
      required: true
    },

    token: {
      type: String,
      default: null,
      index: true
    }
  },
  {
    timestamps: true
  }
);

const User = mongoose.model("User", userSchema);

export { User };
