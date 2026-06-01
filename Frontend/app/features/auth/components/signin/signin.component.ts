import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormGroup, FormControl, Validators } from '@angular/forms';

// Import services and models from barrel files
import { SigninService, SocketService } from '../../../../core/services';
import { Token } from '../../../../core/models';

@Component({
  selector: 'app-signin',
  templateUrl: './signin.component.html',
  styleUrls: ['./signin.component.css'],
  standalone: false
})


export class SigninComponent implements OnInit {
  errorMessage : string; //string para guardar mensagens de erro
  loginForm!: FormGroup;
  latitude: number;
  longitude: number;

  constructor(
  	private router: Router, private signinservice: SigninService, private socketservice: SocketService
  ) {
  		this.errorMessage = "";
      this.latitude = Number.NaN;
      this.longitude = Number.NaN;
    }

  ngOnInit(): void {
  	 this.loginForm = new FormGroup({
      username: new FormControl ('', [Validators.required]),
      password: new FormControl('', Validators.required)
  	 });
  }

  get f(){

    return this.loginForm.controls;

  }

  submit() {
    if (!this.loginForm.valid) {
      return;
    }
    
    this.errorMessage = "";
    const username = this.loginForm.value.username;
    const password = this.loginForm.value.password;

    // First try to get geolocation data
    if ('geolocation' in navigator) {
      // Show loading state could be added here
      
      navigator.geolocation.getCurrentPosition(
        // Success callback
        (position) => {
          this.latitude = position.coords.latitude;
          this.longitude = position.coords.longitude;
          this.authenticateUser(username, password);
        },
        // Error callback
        (err) => {
          // Continue with default coordinates
          this.authenticateUser(username, password);
        },
        // Options
        { timeout: 5000 }
      );
    } else {
      this.authenticateUser(username, password);
    }
  }

  /**
   * Handles the authentication flow with the server
   */
  private authenticateUser(username: string, password: string): void {
    this.signinservice.login(username, password, this.latitude, this.longitude)
      .subscribe({
        next: (result: Token) => {
          this.signinservice.setToken(result);

          if (!this.signinservice.token.token) {
            this.errorMessage = 'Login succeeded, but no token was returned.';
            return;
          }

          try {
            this.socketservice.connect();
          } catch {
            this.errorMessage = 'Could not connect to the realtime auction service.';
            return;
          }

          this.router.navigate(['/auction']);
        },
        error: (error) => {
          this.errorMessage = error instanceof Error ? error.message : String(error);
          this.loginForm.get('username')?.setErrors({ invalid: true });
        }
      });
  }
}
