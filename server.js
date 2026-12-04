
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Groq = require("groq-sdk");

require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// MODELS
const User = require("./models/User");
const AIHistory = require("./models/AIHistory");

// GROQ AI
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

// CORS CONFIGURATION
const allowedOrigins = [
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "https://bizgrow-vj9e.netlify.app"
];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204
}));

app.use(express.json({ limit: "1mb" }));

// REQUEST LOGGER
app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});

// CLEAN TEXT
function cleanText(value, maxLength = 300) {
    if (typeof value !== "string") return "";
    return value.trim().slice(0, maxLength);
}

// SAVE AI HISTORY
async function saveAIHistory(userId, toolType, businessName, inputData, generatedResult) {
    try {
        await AIHistory.create({
            userId,
            toolType,
            businessName,
            inputData,
            generatedResult
        });

        console.log(`${toolType} history saved successfully.`);
    } catch (error) {
        console.error("History Save Error:", error.message);
    }
}

// HOME
app.get("/", (req, res) => {
    res.send("BizGrow Backend is running!");
});

// REGISTER
app.post("/api/auth/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please fill all fields"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword
        });

        res.status(201).json({
            success: true,
            message: "Registration successful!",
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Register Error:", error);

        res.status(500).json({
            success: false,
            message: "Server error during registration"
        });
    }
});

// LOGIN
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.json({
            success: true,
            message: "Login successful!",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        res.status(500).json({
            success: false,
            message: "Server error during login"
        });
    }
});

// AUTHENTICATION MIDDLEWARE
function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Access denied. Please login."
        });
    }

    try {
        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.userId = decoded.id;
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
}

// USER PROFILE
app.get("/api/auth/profile", verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.userId)
            .select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        res.json({
            success: true,
            user
        });

    } catch (error) {
        console.error("Profile Error:", error);

        res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
});

// AI BUSINESS ADVISOR
app.post(
    "/api/ai/business-advisor",
    verifyToken,
    async (req, res) => {
        try {
            const {
                businessName,
                businessType,
                budget,
                targetAudience,
                goal
            } = req.body;

            if (!businessType || !goal) {
                return res.status(400).json({
                    success: false,
                    message: "Business type and goal are required"
                });
            }

            const inputData = {
                businessName: cleanText(businessName),
                businessType: cleanText(businessType),
                budget: cleanText(budget),
                targetAudience: cleanText(targetAudience),
                goal: cleanText(goal)
            };

            const prompt = `
You are BizGrow, a helpful AI business advisor.

Help the user with practical and realistic business guidance.

Business Name: ${inputData.businessName || "Not provided"}
Business Type: ${inputData.businessType}
Budget: ${inputData.budget || "Not provided"}
Target Audience: ${inputData.targetAudience || "Not provided"}
Business Goal: ${inputData.goal}

Give your answer in simple, clear language.

Use these headings:
1. Business Overview
2. Growth Strategies
3. Marketing Ideas
4. Customer Acquisition
5. Action Plan

Give practical suggestions suitable for the user's budget.
Do not guarantee profits or business success.
`;

            const completion = await groq.chat.completions.create({
                model: "openai/gpt-oss-20b",
                messages: [
                    {
                        role: "system",
                        content: "You are BizGrow, an expert and responsible business advisor."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                max_completion_tokens: 1200
            });

            const advice =
                completion.choices[0]?.message?.content;

            if (!advice) {
                return res.status(502).json({
                    success: false,
                    message: "AI did not return a response. Please try again."
                });
            }

            await saveAIHistory(
                req.userId,
                "business-advisor",
                inputData.businessName,
                inputData,
                advice
            );

            res.json({
                success: true,
                message: "AI advice generated successfully!",
                advice
            });

        } catch (error) {
            console.error("AI Advisor Error:", error);

            if (error.status === 429) {
                return res.status(429).json({
                    success: false,
                    message: "AI usage limit reached. Please try again later."
                });
            }

            res.status(500).json({
                success: false,
                message: "Unable to generate AI advice right now."
            });
        }
    }
);

// AI POSTER CONTENT GENERATOR
app.post(
    "/api/ai/poster-content",
    verifyToken,
    async (req, res) => {
        try {
            const {
                businessName,
                businessType,
                posterType,
                product,
                offer,
                details,
                contact,
                location,
                audience,
                style
            } = req.body;

            if (!businessName || !posterType) {
                return res.status(400).json({
                    success: false,
                    message: "Business name and poster type are required."
                });
            }

            const inputData = {
                businessName: cleanText(businessName),
                businessType: cleanText(businessType),
                posterType: cleanText(posterType),
                product: cleanText(product),
                offer: cleanText(offer),
                details: cleanText(details),
                contact: cleanText(contact),
                location: cleanText(location),
                audience: cleanText(audience),
                style: cleanText(style)
            };

            const prompt = `
You are BizGrow AI Poster Creator.

Create professional advertising content for a business poster.

BUSINESS INFORMATION:
Business name: ${inputData.businessName}
Business category: ${inputData.businessType || "Not provided"}
Poster type: ${inputData.posterType}
Product or service: ${inputData.product || "Not provided"}
Offer: ${inputData.offer || "No specific offer"}
Extra details: ${inputData.details || "Not provided"}
Contact information: ${inputData.contact || "Not provided"}
Location: ${inputData.location || "Not provided"}
Target audience: ${inputData.audience || "General audience"}
Design style: ${inputData.style || "Modern and attractive"}

YOUR TASK:
1. Write a catchy poster headline.
2. Write a short supporting headline.
3. Write a clear and attractive description.
4. Write a short call-to-action.
5. Create a detailed image-generation prompt for a realistic, professional product or business photograph.
6. Write a social media caption.
7. Suggest 5 relevant hashtags.

IMAGE PROMPT REQUIREMENTS:
- Use realistic professional photography.
- Describe the main product or subject clearly.
- Include suitable lighting, background, composition and camera perspective.
- Make the image suitable for a commercial advertisement.
- Do not include written words, logos or watermarks inside the generated image.
- Match the image to the selected business and poster type.
- Do not invent specific product features that the user did not provide.

Return ONLY valid JSON in this exact structure:
{
  "headline": "Main poster headline",
  "subheadline": "Supporting headline",
  "description": "Short poster description",
  "callToAction": "Call to action",
  "imagePrompt": "Detailed realistic image generation prompt",
  "socialCaption": "Social media caption",
  "hashtags": ["#Example1", "#Example2", "#Example3", "#Example4", "#Example5"]
}

Do not include Markdown code fences.
`;

            const completion = await groq.chat.completions.create({
                model: "openai/gpt-oss-20b",
                messages: [
                    {
                        role: "system",
                        content: "You create clear, creative and responsible business advertising content. Always return valid JSON."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                response_format: {
                    type: "json_object"
                },
                max_completion_tokens: 1200
            });

            const result =
                completion.choices[0]?.message?.content;

            if (!result) {
                return res.status(502).json({
                    success: false,
                    message: "AI did not generate poster content. Please try again."
                });
            }

            let posterContent;

            try {
                posterContent = JSON.parse(result);
            } catch (parseError) {
                console.error("Poster JSON Parse Error:", parseError);

                return res.status(502).json({
                    success: false,
                    message: "AI returned an invalid response. Please try again."
                });
            }

            await saveAIHistory(
                req.userId,
                "poster-generator",
                inputData.businessName,
                inputData,
                posterContent
            );

            res.json({
                success: true,
                message: "AI poster content generated successfully!",
                poster: posterContent
            });

        } catch (error) {
            console.error("AI Poster Error:", error);

            if (error.status === 429) {
                return res.status(429).json({
                    success: false,
                    message: "AI usage limit reached. Please try again later."
                });
            }

            res.status(500).json({
                success: false,
                message: "Unable to generate poster content right now."
            });
        }
    }
);

// GET AI HISTORY
app.get(
    "/api/ai/history",
    verifyToken,
    async (req, res) => {
        try {
            const { toolType } = req.query;

            const filter = {
                userId: req.userId
            };

            if (toolType) {
                const allowedTypes = [
                    "business-advisor",
                    "marketing-assistant",
                    "poster-generator"
                ];

                if (!allowedTypes.includes(toolType)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid AI tool type."
                    });
                }

                filter.toolType = toolType;
            }

            const history = await AIHistory.find(filter)
                .sort({ createdAt: -1 })
                .limit(100)
                .lean();

            res.json({
                success: true,
                count: history.length,
                history
            });

        } catch (error) {
            console.error("Get History Error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to fetch AI history."
            });
        }
    }
);

// DELETE AI HISTORY ITEM
app.delete(
    "/api/ai/history/:id",
    verifyToken,
    async (req, res) => {
        try {
            if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid history ID."
                });
            }

            const deletedHistory = await AIHistory.findOneAndDelete({
                _id: req.params.id,
                userId: req.userId
            });

            if (!deletedHistory) {
                return res.status(404).json({
                    success: false,
                    message: "History not found."
                });
            }

            res.json({
                success: true,
                message: "AI history deleted successfully."
            });

        } catch (error) {
            console.error("Delete History Error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to delete AI history."
            });
        }
    }
);

// CHECK ENVIRONMENT VARIABLES
if (
    !process.env.MONGO_URI ||
    !process.env.JWT_SECRET ||
    !process.env.GROQ_API_KEY
) {
    console.error(
        "Missing MONGO_URI, JWT_SECRET or GROQ_API_KEY in environment variables."
    );
    process.exit(1);
}

// CONNECT DATABASE AND START SERVER
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB Connected Successfully!");

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`BizGrow Backend running on port ${PORT}`);
        });
    })
    .catch(error => {
        console.error(
            "MongoDB Connection Error:",
            error.message
        );
        process.exit(1);
    });
