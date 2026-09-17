import mongoose from "mongoose";

export const wholesaleRequestSchema = new mongoose.Schema({
  // Contact Information
  contactName: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  phone: {
    type: String,
    required: true,
  },
  address: {
    type: String,
    required: true,
  },
  city: {
    type: String,
    required: true,
  },
  postalCode: {
    type: String,
    required: true,
  },
  country: {
    type: String,
    required: true,
  },

  // Products
  products: [
    {
      productId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true,
      },
      productName: {
        type: String,
        required: true,
      },
      quantity: {
        type: Number,
        required: true,
        // The minimum is per-store (Settings > Wholesale) and enforced in the
        // route: the schema has no tenant context to read it from.
        min: 1,
      },
      unitPrice: {
        type: Number,
        required: true,
      },
      totalPrice: {
        type: Number,
        required: true,
      },
    },
  ],

  // Delivery
  preferredDeliveryDate: {
    type: String,
    required: true,
  },
  deliveryNotes: {
    type: String,
  },

  // Payment (Canadian English + German alternatives)
  paymentMethod: {
    type: String,
    required: true,
    enum: [
      "Pay after confirmation (invoice)",
      "Bank transfer",
      "Credit card",
      "Pre-payment (advance)",
      "Pay on delivery",
      "Vorauszahlung",
      "Rechnung",
      "Banküberweisung",
      "Kreditkarte",
      "Nachnahme",
    ],
  },

  // Extras
  specialRequirements: {
    type: String,
  },

  // Order details
  orderTotal: {
    type: Number,
    required: true,
  },
  submittedAt: {
    type: Date,
    default: Date.now,
  },
  source: {
    type: String,
    default: "website",
  },

  // Status tracking
  status: {
    type: String,
    enum: ["pending", "reviewed", "approved", "rejected", "completed"],
    default: "pending",
  },
  adminNotes: {
    type: String,
  },
  reviewedAt: {
    type: Date,
  },
  reviewedBy: {
    type: String,
  },
  statusHistory: [
    {
      status: { type: String, required: true },
      at: { type: Date, default: Date.now },
      by: { type: String, default: "admin" },
      note: { type: String },
    },
  ],
});

wholesaleRequestSchema.index({ status: 1, submittedAt: -1 });
wholesaleRequestSchema.index({ email: 1 });

const WholesaleRequest = mongoose.models.WholesaleRequest || mongoose.model("WholesaleRequest", wholesaleRequestSchema);

export default WholesaleRequest;
