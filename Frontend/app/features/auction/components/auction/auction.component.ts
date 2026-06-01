import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatTableDataSource } from '@angular/material/table';
import { Subscription } from 'rxjs';

import { AuctionService, SocketService, SigninService } from '../../../../core/services';

import { Item, User, Chat, Marker } from '../../../../core/models';

@Component({
  selector: 'app-auction',
  templateUrl: './auction.component.html',
  styleUrls: ['./auction.component.css'],
  standalone: false
})
export class AuctionComponent implements OnInit, OnDestroy {
  items: Item[];
  dataSource: MatTableDataSource<Item>;
  users: User[];
  displayedColumns: string[];
  message: string;
  destination : string;
  ChatMessage: string;
  showBid: boolean;
  showMessage: boolean;
  selectedItem: Item | null;
  bidForm! : FormGroup;
  userName!: string;
  errorMessage: string;
  mapOptions: { center: { lat: number; lng: number }; zoom: number };
  markers: Marker[];
  isGoogleMapsReady: boolean;
  centerLat: number;
  centerLong: number;
  showRemove: boolean;
  soldHistory: string[];
  chats: Chat[];
  counter: number;
  private subscriptions: Subscription[];

  constructor( private formBuilder: FormBuilder, private router: Router, private socketservice: SocketService, private auctionservice: AuctionService,
   private signinservice: SigninService) {
    this.items = [];
    this.dataSource = new MatTableDataSource(this.items);
    this.users = [];
    this.soldHistory = [];
    this.chats = [];
    this.counter = 0;
    this.subscriptions = [];
    this.message = "";
    this.destination ="";
    this.ChatMessage = "";
    this.showBid = false;
    this.showMessage = false;
    this.userName = this.signinservice.token.username;
    this.errorMessage = "";
    this.displayedColumns = ['description', 'currentbid', 'buynow', 'remainingtime', 'wininguser', 'owner'];
    this.centerLat = Number.isFinite(this.signinservice.latitude) ? this.signinservice.latitude : 38.640026;
    this.centerLong = Number.isFinite(this.signinservice.longitude) ? this.signinservice.longitude : -9.155379;
    this.markers = [];
    this.isGoogleMapsReady = false;
    this.showRemove = false;
    this.selectedItem = null;
    this.mapOptions = {
      center: { lat: this.centerLat, lng: this.centerLong },
      zoom: 10
    };
  }

ngOnInit(): void {
  	 this.message= "Hello " + this.userName + "! Welcome to the SAR auction site.";
     this.waitForGoogleMaps();

     this.socketservice.connect();

  	 this.bidForm = this.formBuilder.group({
      bid: ['', Validators.compose([Validators.required,Validators.pattern("^[0-9]*$")])]
  	 });

     this.subscriptions.push(this.auctionservice.getItems()
        .subscribe({next: result => {
          let receiveddata = result as Item[];
            this.items = receiveddata;
            this.dataSource.data = this.items;
        },
        error: error => this.errorMessage = error instanceof Error ? error.message : String(error) }));

      this.subscriptions.push(this.auctionservice.getUsers()
        .subscribe({
          next: result => {
          this.users = result as User[];
          this.updateMarkers();
        },
        error: error => this.errorMessage = error instanceof Error ? error.message : String(error) }));

      this.subscriptions.push(this.socketservice.getEvent("update:remainingtime")
                      .subscribe(
                        data => {
                          if (data && (data as any).items) {
                            const updatedItems = (data as any).items;
                            for (const updatedItem of updatedItems) {
                              const itemIndex = this.items.findIndex(i => i._id === updatedItem._id);
                              if (itemIndex !== -1) {
                                this.items[itemIndex].remainingtime = updatedItem.remainingtime;
                                this.dataSource.data = [...this.items];
                              }
                            }
                          }
                        }
                      ));

  this.subscriptions.push(this.socketservice.getEvent("newUser:login")
    .subscribe(data => {
      const newUser = data as User;
      if (!this.users.find(u => u.username === newUser.username)) {
        this.users.push(newUser);
        this.updateMarkers();
      }
    }));

  this.subscriptions.push(this.socketservice.getEvent("item:created")
    .subscribe(data => {
      const newItem = data as Item;
      if (!this.items.find(i => i._id === newItem._id)) {
        this.items.push(newItem);
        this.dataSource.data = [...this.items];
      }
    }));

  this.subscriptions.push(this.socketservice.getEvent("item:removed")
    .subscribe(data => {
      const removedData = data as { itemId: string };
      this.items = this.items.filter(item => item._id !== removedData.itemId);
      this.dataSource.data = [...this.items];
      if (this.selectedItem?._id === removedData.itemId) {
        this.closeActionPanels();
      }
    }));

  this.subscriptions.push(this.socketservice.getEvent("item:expired")
    .subscribe(data => {
      const expiredData = data as { itemId: string; message?: string };
      this.items = this.items.filter(item => item._id !== expiredData.itemId);
      this.dataSource.data = [...this.items];
      this.soldHistory.push(expiredData.message || 'Auction expired without bids');
      if (this.selectedItem?._id === expiredData.itemId) {
        this.closeActionPanels();
      }
    }));

  this.subscriptions.push(this.socketservice.getEvent("user:logout")
    .subscribe(data => {
      const loggedOutUser = data as any;
      this.users = this.users.filter(u => u.username !== loggedOutUser.username);
      this.updateMarkers();
    }));

  this.subscriptions.push(this.socketservice.getEvent("receive:message")
    .subscribe(data => {
      const messageData = data as any;
      const newChat: Chat = {
        sender: messageData.from,
        receiver: this.userName,
        message: messageData.message,
        timestamp: new Date(messageData.timestamp)
      } as any;
      this.chats.push(newChat);
      this.destination = messageData.from;
      this.showMessage = true;
    }));

  this.subscriptions.push(this.socketservice.getEvent("item:sold")
    .subscribe(data => {
      const soldData = data as any;
      const itemIndex = this.items.findIndex(i => i._id === soldData.itemId);
      if (itemIndex !== -1) {
        this.items.splice(itemIndex, 1);
        this.dataSource.data = [...this.items];
      }
      this.soldHistory.push(soldData.message || `Item sold to ${soldData.winner} for ${soldData.finalPrice}`);
      if (this.selectedItem?._id === soldData.itemId) {
        this.closeActionPanels();
      }
    }));

  this.subscriptions.push(this.socketservice.getEvent("bid:placed")
    .subscribe(data => {
      const bidData = data as any;
      const itemIndex = this.items.findIndex(i => i._id === bidData.itemId);
      if (itemIndex !== -1) {
        this.items[itemIndex].currentbid = bidData.currentBid;
        this.items[itemIndex].wininguser = bidData.bidder;
        this.dataSource.data = [...this.items];
      }
    }));

  this.subscriptions.push(this.socketservice.getEvent("bid:error")
    .subscribe(data => {
      this.errorMessage = (data as { message?: string }).message || 'Bid failed';
    }));

  this.subscriptions.push(this.socketservice.getEvent("bid:success")
    .subscribe(data => {
      this.message = (data as { message?: string }).message || 'Bid placed successfully';
    }));

  this.subscriptions.push(this.socketservice.getEvent("message:error")
    .subscribe(data => {
      this.errorMessage = (data as { message?: string }).message || 'Message failed';
    }));

  this.subscriptions.push(this.socketservice.getEvent("message:sent")
    .subscribe(data => {
      this.message = (data as { message?: string }).message || 'Message sent successfully';
    }));
}

  ngOnDestroy(): void {
    for (const subscription of this.subscriptions) {
      subscription.unsubscribe();
    }
  }

   logout(){
    const finishLogout = () => {
      this.socketservice.disconnect();
      this.signinservice.logout();
      this.router.navigate(['/signin']);
    };

    this.signinservice.logoutFromServer().subscribe({
      next: finishLogout,
      error: finishLogout
    });
  }

  onRowClicked(item: Item){
  	this.selectedItem = item;
  	this.showBid = true;
    
    if (item.owner === this.userName) {
      this.showRemove = true;
      this.showMessage = false;
    }
    else {
      this.showRemove = false;
      this.destination = this.selectedItem.owner;
      this.showMessage = true;
    }
  }

  onMessageSender(ClickedChat: Chat) {
    this.destination = ClickedChat.sender;
    this.showMessage = true;
  }

   submit(){
    if (!this.bidForm.valid || !this.selectedItem) {
      this.errorMessage = "Please select an item and enter a valid bid amount";
      return;
    }

    const bidAmount = parseInt(this.bidForm.value.bid, 10);

    const minimumBid = this.selectedItem.currentbid + (this.selectedItem.minBidIncrement || 10);
    if (bidAmount < minimumBid) {
      this.errorMessage = `Bid must be at least ${minimumBid}`;
      return;
    }

    this.socketservice.sendEvent('send:bid', {
      itemId: this.selectedItem._id,
      amount: bidAmount
    });

    this.bidForm.reset();
    this.closeActionPanels();
  }

  sendMessage(){
    if (!this.ChatMessage || !this.destination) {
      this.errorMessage = "Please enter a message and select a recipient";
      return;
    }

    this.socketservice.sendEvent('send:message', {
      recipient: this.destination,
      message: this.ChatMessage
    });

    this.chats.push({
      sender: this.userName,
      receiver: this.destination,
      message: this.ChatMessage,
      timestamp: new Date()
    } as any);

    this.ChatMessage = "";
  }

   cancelBid(){
   	this.bidForm.reset();
    this.closeActionPanels();
   }

   buyNow(){
    if (!this.selectedItem) {
      return;
    }
   	this.bidForm.setValue({
   		bid: this.selectedItem.buynow
   	});
   	this.message= this.userName + " please press the Submit Bid button to procced with the Buy now order.";
   }

  removeItem() {
    if (!this.selectedItem || !this.selectedItem._id) {
      this.errorMessage = "Please select a valid item to remove";
      return;
    }

    const itemId = this.selectedItem._id as string;

    this.auctionservice.removeItem(itemId).subscribe({
      next: (result) => {
        this.items = this.items.filter(item => item._id !== itemId);
        this.dataSource.data = [...this.items];
        this.message = "Item removed successfully";
        this.closeActionPanels();
      },
      error: (error) => {
        this.errorMessage = error instanceof Error ? error.message : String(error);
      }
    });
  }

  getTimeProgress(item: Item): number {
    if (!item || !item.remainingtime) {
      return 0;
    }

    const maxTime = this.getTotalAuctionSeconds(item);
    const remainingTime = item.remainingtime;
    
    const elapsedPercentage = ((maxTime - remainingTime) / maxTime) * 100;
    
    return Math.min(Math.max(elapsedPercentage, 0), 100);
  }

  getTimeProgressColor(item: Item): string {
    if (!item || !item.remainingtime) {
      return 'warn';
    }

    const progress = this.getTimeProgress(item);

    if (progress < 50) {
      return 'primary';
    } 
    else if (progress < 75) {
      return 'accent';
    } 
    else {
      return 'warn';
    }
  }

  private updateMarkers(): void {
    this.markers = this.users
      .filter(user => typeof user.latitude === 'number' && typeof user.longitude === 'number')
      .map(user => ({
        position: { lat: user.latitude, lng: user.longitude },
        label: user.username
      }));
  }

  private closeActionPanels(): void {
    this.selectedItem = null;
    this.showBid = false;
    this.showRemove = false;
    this.showMessage = false;
  }

  private getTotalAuctionSeconds(item: Item): number {
    if (item.startTime && item.endTime) {
      const totalSeconds = (new Date(item.endTime).getTime() - new Date(item.startTime).getTime()) / 1000;
      return Math.max(totalSeconds, 1);
    }

    return Math.max(item.remainingtime, 1);
  }

  private waitForGoogleMaps(attempt = 0): void {
    if ((window as any).google?.maps) {
      this.isGoogleMapsReady = true;
      return;
    }

    if (attempt >= 50) {
      return;
    }

    setTimeout(() => this.waitForGoogleMaps(attempt + 1), 100);
  }

}
