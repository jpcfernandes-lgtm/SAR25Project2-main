import * as jwt from 'jsonwebtoken';
import { Server, Socket } from 'socket.io';
import config from '../config/config';
import Item from '../models/item';
import User from '../models/user';

interface DecodedToken {
  username: string;
  sub: string;
}

interface BidData {
  itemId: string;
  amount: number;
}

interface MessageData {
  recipient: string;
  message: string;
}

class SocketService {
  private io: Server | null = null;
  private socketIDbyUsername: Map<string, string> = new Map();
  private usernamebySocketID: Map<string, string> = new Map();
  private intervalId: NodeJS.Timeout | null = null;

  public init(io: Server): void {
    this.io = io;
    
    io.use((socket: Socket, next) => {
      const authData = socket.handshake.auth as Record<string, unknown> | undefined;
      const queryToken = socket.handshake.query?.['token'];
      const token =
        (typeof queryToken === 'string' ? queryToken : undefined) ||
        (typeof authData?.['token'] === 'string' ? authData['token'] : undefined);

      if (token) {
        jwt.verify(token, config.jwtSecret, (err: jwt.VerifyErrors | null, decoded: unknown) => {
          if (err) {
            console.error('Socket authentication error:', err.message);
            return next(new Error('Authentication error'));
          }
          socket.data.decoded_token = decoded;
          next();
        });
      } else {
        next(new Error('Authentication error: No token provided'));
      }
    });

    this.setupSocketEvents();
    this.startAuctionTimer();
  }

  private setupSocketEvents(): void {
    if (!this.io) return;

    this.io.on('connection', (socket: Socket) => {
      const decodedToken = socket.data.decoded_token as DecodedToken;
      const username = decodedToken.username;
      

      this.socketIDbyUsername.set(username, socket.id);
      this.usernamebySocketID.set(socket.id, username);

      this.io?.emit('newUser:login', { username, socketId: socket.id });

      socket.on('send:bid', async (data: BidData) => {
        await this.handleBid(socket, data, username);
      });

      socket.on('send:message', (chat: MessageData) => {
        this.handleMessage(socket, chat, username);
      });

      socket.on('disconnect', async () => {
        const disconnectedUsername = this.usernamebySocketID.get(socket.id);
        this.usernamebySocketID.delete(socket.id);
        if (disconnectedUsername) {
          const hasOtherSockets = [...this.usernamebySocketID.values()].includes(disconnectedUsername);

          if (!hasOtherSockets) {
            this.socketIDbyUsername.delete(disconnectedUsername);
            await User.findOneAndUpdate({ username: disconnectedUsername }, { islogged: false });
            this.io?.emit('user:logout', { username: disconnectedUsername });
          } else if (this.socketIDbyUsername.get(disconnectedUsername) === socket.id) {
            const nextSocketId = [...this.usernamebySocketID.entries()]
              .find(([, mappedUsername]) => mappedUsername === disconnectedUsername)?.[0];

            if (nextSocketId) {
              this.socketIDbyUsername.set(disconnectedUsername, nextSocketId);
            }
          }
        }
      });
    });
  }

  private async handleBid(socket: Socket, data: BidData, username: string): Promise<void> {
    try {
      const { itemId, amount } = data;

      if (!itemId || !amount || amount <= 0) {
        socket.emit('bid:error', { message: 'Invalid bid data' });
        return;
      }

      const item = await Item.findById(itemId);

      if (!item) {
        socket.emit('bid:error', { message: 'Item not found' });
        return;
      }

      if (!item.biddingOpen || item.sold) {
        socket.emit('bid:error', { message: 'Bidding is closed for this item' });
        return;
      }

      if (item.owner === username) {
        socket.emit('bid:error', { message: 'You cannot bid on your own items' });
        return;
      }

      if (amount >= item.buynow) {
        item.currentbid = item.buynow;
        item.wininguser = username;
        item.sold = true;
        item.biddingOpen = false;
        item.bids.push({
          bidder: username,
          amount: item.buynow,
          timestamp: new Date()
        });
        await item.save();

        this.io?.emit('item:sold', {
          itemId,
          winner: username,
          finalPrice: item.buynow,
          message: `${username} won the auction with buy now price!`
        });
      } else {
        const minimumBid = item.currentbid + item.minBidIncrement;
        if (amount < minimumBid) {
          socket.emit('bid:error', { 
            message: `Bid must be at least ${minimumBid}`,
            currentBid: item.currentbid,
            minIncrement: item.minBidIncrement
          });
          return;
        }

        item.currentbid = amount;
        item.wininguser = username;
        item.bids.push({
          bidder: username,
          amount,
          timestamp: new Date()
        });
        await item.save();

        this.io?.emit('bid:placed', {
          itemId,
          bidder: username,
          amount,
          currentBid: item.currentbid,
          wininguser: item.wininguser,
          timestamp: new Date()
        });
      }

      socket.emit('bid:success', { message: 'Bid placed successfully' });
    } catch (error) {
      console.error('Error handling bid:', error);
      socket.emit('bid:error', { message: 'Error processing bid' });
    }
  }

  private handleMessage(socket: Socket, data: MessageData, sender: string): void {
    try {
      const { recipient, message } = data;

      if (!recipient || !message) {
        socket.emit('message:error', { message: 'Invalid message data' });
        return;
      }

      const recipientSocketId = this.socketIDbyUsername.get(recipient);

      if (!recipientSocketId) {
        socket.emit('message:error', { message: 'Recipient is not online' });
        return;
      }

      this.io?.to(recipientSocketId).emit('receive:message', {
        from: sender,
        message,
        timestamp: new Date()
      });

      socket.emit('message:sent', { message: 'Message sent successfully' });
    } catch (error) {
      console.error('Error handling message:', error);
      socket.emit('message:error', { message: 'Error sending message' });
    }
  }

  private startAuctionTimer(): void {
    this.intervalId = setInterval(async () => {
      try {
        const items = await Item.find({ sold: false, biddingOpen: true });

        for (const item of items) {
          item.remainingtime = Math.max(0, item.remainingtime - 1);

          if (item.remainingtime <= 0) {
            item.biddingOpen = false;
            
            if (item.bids.length > 0) {
              const lastBid = item.bids[item.bids.length - 1];
              item.wininguser = lastBid.bidder;
              item.sold = true;

              this.io?.emit('item:sold', {
                itemId: item._id.toString(),
                winner: lastBid.bidder,
                finalPrice: lastBid.amount
              });
            } else {
              this.io?.emit('item:expired', {
                itemId: item._id.toString(),
                message: `${item.description} expired without bids`
              });
            }
          }

          await item.save();
        }

        const activeItems = await Item.find({ sold: false, biddingOpen: true }).select(
          '_id remainingtime biddingOpen currentbid'
        ).lean();

        if (activeItems.length > 0) {
          this.io?.emit('update:remainingtime', { items: activeItems });
        }
      } catch (error) {
        console.error('Error in auction timer:', error);
      }
    }, 1000);
  }

  public newLoggedUserBroadcast(newUser: any): void {
    if (this.io) {
      this.io.emit('newUser:login', newUser);
    }
  }

  public userLoggedOutBroadcast(loggedOutUser: any): void {
    if (this.io) {
      this.io.emit('user:logout', loggedOutUser);
    }
  }

  public newItemBroadcast(newItem: any): void {
    if (this.io) {
      this.io.emit('item:created', newItem);
    }
  }

  public itemRemovedBroadcast(removedItem: { itemId: string }): void {
    if (this.io) {
      this.io.emit('item:removed', removedItem);
    }
  }

  public cleanup(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }
}

export default new SocketService();
