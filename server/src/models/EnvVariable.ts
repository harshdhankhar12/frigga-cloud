import mongoose, { type Document, type Model, Schema } from 'mongoose';
import { ENVIRONMENTS, type EnvironmentName } from './Project.js';

export interface IEnvVariable extends Document {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  environment: EnvironmentName;
  key: string;
  value: string;
  isSecret: boolean;
  description: string;
  updatedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const envVariableSchema = new Schema<IEnvVariable>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: true,
    },
    key: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: [/^[A-Z][A-Z0-9_]*$/, 'Key must be UPPER_SNAKE_CASE'],
      maxlength: 120,
    },
    value: {
      type: String,
      required: true,
      maxlength: 4000,
    },
    isSecret: {
      type: Boolean,
      default: false,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

envVariableSchema.index({ projectId: 1, environment: 1, key: 1 }, { unique: true });

export const EnvVariable: Model<IEnvVariable> = mongoose.model<IEnvVariable>(
  'EnvVariable',
  envVariableSchema
);
