export interface Bid {
  bidder: string;
  amount: number;
  timestamp: Date;
}

export class Item {

	constructor (
      public description: string,
      public currentbid: number,
      public remainingtime: number,
      public buynow: number,
      public owner: string,
      public _id?: string,
      public initialBid?: number,
      public minBidIncrement?: number,
      public wininguser?: string,
      public sold?: boolean,
      public biddingOpen?: boolean,
      public bids?: Bid[],
      public startTime?: Date,
      public endTime?: Date,
      public createdAt?: Date,
      public updatedAt?: Date
	){}
}
