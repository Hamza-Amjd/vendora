import mongoose from "mongoose";

export const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
  },
  type: {
    type: String,
    enum: ["standard", "custom", "blindbox"],
    default: "standard",
  },
  subs: {
    type: [String],
    default: [],
  },
  image: {
    type: String,
    required: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  }
})

const Category = mongoose.models.Category || mongoose.model("Category", categorySchema);

export default Category;