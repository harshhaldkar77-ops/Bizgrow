
const mongoose = require("mongoose");

const aiHistorySchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        toolType: {
            type: String,
            enum: [
                "business-advisor",
                "marketing-assistant",
                "poster-generator"
            ],
            required: true
        },

        businessName: {
            type: String,
            default: ""
        },

        inputData: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },

        generatedResult: {
            type: mongoose.Schema.Types.Mixed,
            required: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("AIHistory", aiHistorySchema);
