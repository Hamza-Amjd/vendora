import mongoose from "mongoose";

export const leadSchema = new mongoose.Schema({
    name: { type: String, required: false },
    email: { type: String, required: true },
    type: {
        type: String,
        enum: ["newsletter", "loyalty"],
        required: true
    },
    status: {
        type: String,
        enum: ["pending", "actioned"],
        default: "pending"
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
});

leadSchema.index({ type: 1, status: 1 });
leadSchema.index({ createdAt: -1 });

const Lead = mongoose.models.Lead || mongoose.model("Lead", leadSchema);

export default Lead;
