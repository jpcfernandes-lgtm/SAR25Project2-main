import mongoose, { Schema, Document } from 'mongoose';

export interface IBid {
  bidder: string;
  amount: number;
  timestamp: Date;
}

export interface IItem extends Document {
  _id: mongoose.Types.ObjectId;
  description: string;
  currentbid: number;
  initialBid: number;
  minBidIncrement: number;
  remainingtime: number;
  startTime: Date;
  endTime: Date;
  buynow: number;
  wininguser?: string;
  sold: boolean;
  owner: string;
  biddingOpen: boolean;
  bids: IBid[];
  createdAt: Date;
  updatedAt: Date;
}

const ItemSchema = new Schema<IItem>(
  {
    description: {
      type: String,
      required: [true, 'Description is required'],
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [500, 'Description cannot exceed 500 characters'],
      trim: true
    },
    currentbid: {
      type: Number,
      required: true,
      min: [0, 'Current bid cannot be negative']
    },
    initialBid: {
      type: Number,
      required: true,
      min: [0, 'Initial bid cannot be negative']
    },
    minBidIncrement: {
      type: Number,
      default: 10,
      min: [1, 'Minimum bid increment must be at least 1']
    },
    remainingtime: {
      type: Number,
      required: true,
      min: [0, 'Remaining time cannot be negative']
    },
    startTime: {
      type: Date,
      default: Date.now
    },
    endTime: {
      type: Date,
      required: true
    },
    buynow: {
      type: Number,
      required: true,
      min: [0, 'Buy now price cannot be negative'],
      validate: {
        validator: function(v: number) {
          return v > (this as unknown as { initialBid: number }).initialBid;
        },
        message: 'Buy now price must be greater than initial bid'
      }
    },
    wininguser: {
      type: String,
      default: null
    },
    sold: {
      type: Boolean,
      default: false
    },
    owner: {
      type: String,
      required: [true, 'Owner is required']
    },
    biddingOpen: {
      type: Boolean,
      default: true
    },
    bids: [
      {
        bidder: {
          type: String,
          required: true
        },
        amount: {
          type: Number,
          required: true,
          min: [0, 'Bid amount cannot be negative']
        },
        timestamp: {
          type: Date,
          default: Date.now
        }
      }
    ]
  },
  { timestamps: true }
);

ItemSchema.index({ sold: 1, remainingtime: 1 });
ItemSchema.index({ owner: 1 });
ItemSchema.index({ biddingOpen: 1 });

export default mongoose.model<IItem>('Item', ItemSchema);
