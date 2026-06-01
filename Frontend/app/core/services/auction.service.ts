import { Injectable } from '@angular/core';
import { throwError } from 'rxjs';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { catchError, map } from 'rxjs/operators';
import { SigninService } from './signin.service';

@Injectable({
  providedIn: 'root'
})
export class AuctionService {

  private removeItemUrl;

  constructor(private http: HttpClient, private signinService: SigninService) {
    this.removeItemUrl = "/api/removeitem";
  }

  getItems() {
        let headers = new HttpHeaders({ 'Authorization': 'Bearer ' + this.signinService.token.token });
        let options = { headers: headers };

        return this.http.get<any>('/api/items', options)
              .pipe(
                map((response: any) => {
                  if (Array.isArray(response)) {
                    return response;
                  } else if (response && Array.isArray(response.items)) {
                    return response.items;
                  } else {
                    return [];
                  }
                }),
                catchError(this.handleError)
              );
    }

   getUsers() {
        let headers = new HttpHeaders({ 'Authorization': 'Bearer ' + this.signinService.token.token });
        const options = { headers: headers };

        return this.http.get<any>('/api/users', options)
              .pipe(
                map((response: any) => {
                  if (Array.isArray(response)) {
                    return response;
                  } else if (response && Array.isArray(response.users)) {
                    return response.users;
                  } else {
                    return [];
                  }
                }),
                catchError(this.handleError)
              );
   }

  removeItem(itemId: string) {
    let headers = new HttpHeaders({ 'Authorization': 'Bearer ' + this.signinService.token.token });
    let options = { headers: headers };

    return this.http.post<any>(this.removeItemUrl, { itemId }, options)
      .pipe(
        catchError(this.handleError)
      );
  }
   private handleError (error: HttpErrorResponse) {
    let errMsg:string;
    if (error.error instanceof ErrorEvent) {
      errMsg = error.error.message ? error.error.message : error.toString()
    } else {
      errMsg = error.status + ' - ' + error.statusText;
    }
    return throwError(()=> new Error (errMsg));
    };

}
