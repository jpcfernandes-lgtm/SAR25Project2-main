import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

// Import models from their new location
import { Token } from '../models/token';

@Injectable({
  providedIn: 'root'
})
export class SigninService {
  public token: Token; //token que guarda o username e o jwt
  private signinUrl: string;
  private logoutUrl: string;
  public latitude: number;
  public longitude: number;

  //constructor receives Http object from angular 2 for api calls.
  constructor(private http: HttpClient) {
    //set token if saved in local storage
    this.signinUrl = '/api/authenticate'; //URL to API authenticate service
    this.logoutUrl = '/api/logout';
    this.latitude = Number.NaN;
    this.longitude = Number.NaN;
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null') as Token | null;
    this.token = currentUser ?? new Token('', ''); //se existir um token no local storage usa-o senão inicializa com um token vazio
  }

  login (username: string, password: string, latitude: number, longitude: number) {
    this.latitude = latitude;
    this.longitude = longitude;

      return this.http.post<Token>(this.signinUrl, { username: username, password: password, latitude: latitude, longitude: longitude})
              .pipe(
                        catchError(this.handleError)
                      );
  }

  setToken (token: Token): void { //guarda o token recebido do backend e guarda no local storage. mantem o user logged mesmo que se de refresh a pagina
    this.token = new Token(token.username, token.token);
    localStorage.setItem('currentUser', JSON.stringify({username: token.username, token:token.token}));

  }

  logoutFromServer() {
    const headers = new HttpHeaders({ 'Authorization': 'Bearer ' + this.token.token });
    return this.http.post(this.logoutUrl, {}, { headers })
      .pipe(catchError(this.handleError));
  }

  logout (): void { //limpa o token e remove do local storage, logg out do user
  	this.token = new Token('', '');
  	localStorage.removeItem ('currentUser');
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
      const serverMessage = typeof error.error?.message === 'string' ? error.error.message : error.statusText;
      errMsg = error.status + ' - ' + serverMessage;
    }
    return throwError(()=> new Error (errMsg));
    };

}
