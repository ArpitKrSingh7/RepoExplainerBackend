import mongoose, { Schema, Document } from 'mongoose';

export interface IProject extends Document {
  owner: string;
  repoName: string;
  githubUrl: string;
  mainLanguage?: string;
  summary?: string;
  treeStructure: any;
  userId: mongoose.Types.ObjectId;
  chatHistory: {
    role: 'user' | 'model';
    content: string;
    uiComponent?: string;
    uiData?: any;
    timestamp: Date;
  }[];
  vectorNamespace: string;
}

const projectSchema = new Schema<IProject>(
  {
    owner: { type: String, required: true },
    repoName: { type: String, required: true },
    githubUrl: { type: String, required: true },
    mainLanguage: { type: String },
    summary: { type: String },
    treeStructure: { type: Schema.Types.Mixed },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    chatHistory: [
      {
        role: {
          type: String,
          enum: ['user', 'model'],
          required: true,
        },
        content: { type: String, required: true },
        uiComponent: { type: String }, // For Tambo UI "Magic"
        uiData: { type: Schema.Types.Mixed },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    vectorNamespace: {
      type: String,
      unique: true,
    },
  },
  { timestamps: true },
);

const Project = mongoose.model<IProject>('Project', projectSchema);

export default Project;
