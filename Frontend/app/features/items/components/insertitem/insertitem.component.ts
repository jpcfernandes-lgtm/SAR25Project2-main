import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormGroup, FormControl, Validators } from '@angular/forms';

// Import services and models from barrel files
import { InsertitemService, SigninService, SocketService } from '../../../../core/services';
import { Item } from '../../../../core/models';

@Component({
  selector: 'app-insertitem',
  templateUrl: './insertitem.component.html',
  styleUrls: ['./insertitem.component.css'],
  standalone: false
})
export class InsertitemComponent implements OnInit {
  errorMessage : string; // string to store error messages
  itemForm!: FormGroup;
  userName!: string;

  constructor(
  	private insertitemservice: InsertitemService, private router: Router, private signinservice: SigninService, private socketservice: SocketService
  ) {
  	  this.errorMessage = "";
  	  this.userName = this.signinservice.token.username;
  	}

  ngOnInit(): void {
  	 this.itemForm = new FormGroup({
      description: new FormControl ('', [Validators.required]),
      currentbid: new FormControl ('', [Validators.required, Validators.pattern("^[0-9]*$")]), 
      buynow: new FormControl ('', [Validators.required, Validators.pattern("^[0-9]*$")]), 
      remainingtime: new FormControl ('', [Validators.required, Validators.pattern("^[0-9]*$")]), 
      owner: new FormControl ('', [Validators.required])
  	 });
     this.itemForm.patchValue({owner: this.userName});
  }

  get f(){

    return this.itemForm.controls;

  }

  submit(){
  	 this.insertitemservice.submitNewItem(this.itemForm.value)
   	   .subscribe({
   	   	  next:result => {
   	   	  	 	//item inserted successfully, navigate to auction page
   	   	  	 	this.router.navigate(['/auction']);
   	   	  }, //callback to cath errors thrown bby the Observable in the service
   	   	  error: error => {
   	   	  	this.errorMessage = <any>error;
   	   	  }
        });
  }

  clearForm() {
  	//clears what is appering in the form
  	this.itemForm.reset();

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

}
