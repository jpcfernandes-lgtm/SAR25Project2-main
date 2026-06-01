import { Injectable } from '@angular/core';
import { throwError } from 'rxjs';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})

export class RegisterService {
  private registerUrl: string;
  
  constructor(private http: HttpClient) { 
  	this.registerUrl = "/api/newuser";
  }

  // Http POST call to the api to submit the new user data returns a boolean observer to indicate success
 submitNewUser (user: any) {
              
              return this.http.post<any>(this.registerUrl, user)
                     .pipe(
                        catchError(this.handleError)
                      );
 }

  /**
   * Handle Http operation that failed.
   */
   private handleError (error: HttpErrorResponse) {
    let errMsg:string;
    if (error.error instanceof ErrorEvent) {
    // A client-side or network error occurred. Handle it accordingly.
      errMsg = error.error.message ? error.error.message : error.toString()
    } else {
    // The backend returned an unsuccessful response code.
    // The response body may contain clues as to what went wrong,
      const serverMessage = typeof error.error?.message === 'string' ? error.error.message : error.statusText;
      errMsg = error.status + ' - ' + serverMessage;
    }
    return throwError(()=> new Error (errMsg));
    }; 

}
