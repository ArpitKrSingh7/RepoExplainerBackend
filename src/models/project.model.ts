import mongoose, { Schema, Document, Model } from 'mongoose';

// The shape of the "Wizardry" analysis from Gemini
export interface IAiAnalysis {
  projectName: string;
  summary: string; // Matched with Schema
  techStack: string[];
  keyFeatures: string[];
  architecture: {
    style: string;
    explanation: string;
  };
  complexity: string;
}

// The shape of a Chat Message in history
export interface IChatMessage {
  role: 'user' | 'model';
  content: string;
  uiComponent?: string; // e.g., "TreeVisualizer", "CodeCard"
  uiData?: any; // JSON data for the UI component
  timestamp: Date;
}

// The Main Project Document
export interface IProject extends Document {
  owner: string;
  repoName: string;
  githubUrl: string;
  userId: mongoose.Types.ObjectId;

  // Structured AI Data
  aiAnalysis: IAiAnalysis;

  // File System
  treeStructure: any[];

  // Chat & Memory
  chatHistory: IChatMessage[];
  vectorNamespace?: string; // Optional (unique ID for Pinecone)

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    owner: { type: String, required: true },
    repoName: { type: String, required: true },
    githubUrl: { type: String, required: true },

    // Relationship to User
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // The Nested "Wizardry" Object
    aiAnalysis: {
      projectName: { type: String, required: true },
      summary: { type: String, required: true }, // Aligned with Interface
      techStack: [{ type: String }],
      keyFeatures: [{ type: String }],
      architecture: {
        style: { type: String },
        explanation: { type: String },
      },
      complexity: { type: String },
    },

    treeStructure: { type: Schema.Types.Mixed },

    chatHistory: [
      {
        role: {
          type: String,
          enum: ['user', 'model'],
          required: true,
        },
        content: { type: String, required: true },
        uiComponent: { type: String },
        uiData: { type: Schema.Types.Mixed },
        timestamp: { type: Date, default: Date.now },
      },
    ],

    // Vector DB Namespace (Unique ID for RAG)
    // Not required initially, but must be unique if present
    vectorNamespace: {
      type: String,
      unique: true,
      sparse: true, // Allows multiple documents to have null/undefined
    },
  },
  { timestamps: true },
);

const Project = mongoose.model<IProject>('Project', projectSchema);

export default Project;
