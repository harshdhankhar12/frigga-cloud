import mongoose, { type Document, type Model, Schema } from 'mongoose';

export const ENVIRONMENTS = ['development', 'staging', 'production'] as const;
export type EnvironmentName = (typeof ENVIRONMENTS)[number];

export interface IProject extends Document {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  environments: EnvironmentName[];
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 280,
      default: '',
    },
    environments: {
      type: [String],
      enum: ENVIRONMENTS,
      default: [...ENVIRONMENTS],
      validate: {
        validator: (arr: string[]) => arr.length > 0,
        message: 'Project must include at least one environment',
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

projectSchema.index({ ownerId: 1, slug: 1 }, { unique: true });

export const Project: Model<IProject> = mongoose.model<IProject>('Project', projectSchema);
