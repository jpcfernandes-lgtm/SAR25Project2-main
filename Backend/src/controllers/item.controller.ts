import { Request, Response } from 'express';
import Item from '../models/item';
import socketService from '../services/socket.service';

interface DecodedToken {
  username: string;
  sub: string;
}

export const createItem = async (req: Request, res: Response): Promise<void> => {
  try {
    const { description, initialBid, minBidIncrement, durationSeconds, durationMinutes, buynow } = req.body;
    const decodedToken = (req as any).auth as DecodedToken;
    const initialBidValue = Number(initialBid);
    const buyNowValue = Number(buynow);
    const minBidIncrementValue = minBidIncrement === undefined ? 10 : Number(minBidIncrement);
    const auctionDurationSeconds = Number(durationSeconds ?? durationMinutes);

    if (!description || initialBid === undefined || !auctionDurationSeconds || buynow === undefined) {
      res.status(400).json({
        message: 'Description, initial bid, duration in seconds and buy now price are required'
      });
      return;
    }

    if (
      !Number.isFinite(initialBidValue) ||
      !Number.isFinite(buyNowValue) ||
      !Number.isFinite(minBidIncrementValue) ||
      !Number.isFinite(auctionDurationSeconds) ||
      initialBidValue < 0 ||
      buyNowValue <= initialBidValue ||
      minBidIncrementValue <= 0 ||
      auctionDurationSeconds <= 0
    ) {
      res.status(400).json({
        message: 'Invalid values: initial bid must be >= 0, buy now > initial bid, minimum increment > 0, duration > 0'
      });
      return;
    }

    const startTime = new Date();
    const endTime = new Date(startTime.getTime() + auctionDurationSeconds * 1000);

    const item = await Item.create({
      description,
      currentbid: initialBidValue,
      initialBid: initialBidValue,
      minBidIncrement: minBidIncrementValue,
      remainingtime: auctionDurationSeconds,
      startTime,
      endTime,
      buynow: buyNowValue,
      owner: decodedToken.username,
      biddingOpen: true,
      sold: false,
      bids: []
    });

    socketService.newItemBroadcast({
      _id: item._id,
      description: item.description,
      currentbid: item.currentbid,
      remainingtime: item.remainingtime,
      startTime: item.startTime,
      endTime: item.endTime,
      buynow: item.buynow,
      owner: item.owner,
      biddingOpen: item.biddingOpen,
      sold: item.sold,
      createdAt: item.createdAt
    });

    res.status(201).json({
      message: 'Item created successfully',
      item: {
        _id: item._id,
        description: item.description,
        currentbid: item.currentbid,
        remainingtime: item.remainingtime,
        startTime: item.startTime,
        endTime: item.endTime,
        buynow: item.buynow,
        owner: item.owner,
        biddingOpen: item.biddingOpen,
        sold: item.sold,
        createdAt: item.createdAt
      }
    });
  } catch (error) {
    console.error('Error creating item:', error);
    res.status(500).json({
      message: 'Error creating item',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

export const removeItem = async (req: Request, res: Response): Promise<void> => {
  try {
    const { itemId } = req.body;
    const decodedToken = (req as any).auth as DecodedToken;

    if (!itemId) {
      res.status(400).json({ message: 'Item ID is required' });
      return;
    }

    const item = await Item.findById(itemId);

    if (!item) {
      res.status(404).json({ message: 'Item not found' });
      return;
    }

    if (item.owner !== decodedToken.username) {
      res.status(403).json({ message: 'You can only remove your own items' });
      return;
    }

    if (item.bids.length > 0) {
      res.status(400).json({ message: 'Cannot remove item with bids' });
      return;
    }

    await Item.findByIdAndDelete(itemId);
    socketService.itemRemovedBroadcast({ itemId });

    res.json({ message: 'Item removed successfully', itemId });
  } catch (error) {
    console.error('Error removing item:', error);
    res.status(500).json({
      message: 'Error removing item',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

export const getItems = async (req: Request, res: Response): Promise<void> => {
  try {
    const items = await Item.find({ sold: false, biddingOpen: true }).select(
      'description currentbid initialBid minBidIncrement remainingtime startTime endTime buynow owner wininguser sold biddingOpen bids createdAt updatedAt'
    ).lean();

    if (!items || items.length === 0) {
      res.json({
        message: 'No active items available',
        items: []
      });
      return;
    }

    res.json({
      message: 'Items retrieved successfully',
      count: items.length,
      items
    });
  } catch (error) {
    console.error('Error retrieving items:', error);
    res.status(500).json({
      message: 'Error retrieving items',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};
