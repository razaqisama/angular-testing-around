import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class SignalingService {
  private socket!: WebSocket;

  connect(onMessageCallback: (data: any) => void): void {
    this.socket = new WebSocket('ws://localhost:8080');
    this.socket.onopen = () => console.log('Connected to signaling server');
    this.socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      onMessageCallback(data);
    };
    this.socket.onclose = () => console.log('Disconnected from signaling server');
  }

  sendMessage(message: any): void {
    this.socket.send(JSON.stringify(message));
  }
}
