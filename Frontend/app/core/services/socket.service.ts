import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Socket } from 'ngx-socket-io';
import { SigninService } from './signin.service';

@Injectable({
  providedIn: 'root'
})
export class SocketService {
  private connectionHandlersRegistered = false;

  constructor(private signInService: SigninService, private socket: Socket) { }

  connect(): void {
    const token = this.signInService.token.token;

    if (!token) {
      return;
    }

    if (this.isConnected()) {
      return;
    }

    (this.socket.ioSocket as any).auth = { token };

    if (this.socket.ioSocket.io?.opts) {
      (this.socket.ioSocket.io.opts as any).auth = { token };
    }

    this.registerConnectionHandlers();
    this.socket.connect();
  }

  isConnected(): boolean {
    return !!this.socket.ioSocket?.connected;
  }

  disconnect(): void {
    this.socket.disconnect();
  }

  sendEvent(eventName: string, data: any): void {
    if (!this.isConnected()) {
      return;
    }

    this.socket.emit(eventName, data);
  }

  getEvent(eventName: string): Observable<any> {
    return new Observable(observer => {
      const handler = (data: any) => {
        observer.next(data);
      };

      this.socket.ioSocket.on(eventName, handler);

      return () => {
        this.socket.ioSocket.off(eventName, handler);
      };
    });
  }

  private registerConnectionHandlers(): void {
    if (this.connectionHandlersRegistered) {
      return;
    }

    this.connectionHandlersRegistered = true;

    this.socket.ioSocket.on('connect_error', (error: Error) => {
      console.error('Socket connection error:', error.message);
    });
  }
}
