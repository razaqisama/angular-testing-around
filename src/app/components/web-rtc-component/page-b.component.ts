import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { io } from 'socket.io-client';

@Component({
  standalone: true,
  selector: 'app-page-b',
  template: `
    <video #rightVideo id="rightVideo" width="600" autoplay playsinline muted></video>
    <button (click)="startVideo()">Enable Playback</button>
  `,
})
export class PageBComponent implements AfterViewInit, OnDestroy {
  @ViewChild('rightVideo', { static: true }) rightVideo!: ElementRef<HTMLVideoElement>;

  private peerConnection = new RTCPeerConnection();
  private socket = io('http://192.168.1.160:3000'); // Connect to signaling server

  ngAfterViewInit(): void {
    const rightVideo = this.rightVideo.nativeElement;
  
    // When we receive an 'offer', create an answer
    this.socket.on('offer', async (offer) => {
      await this.peerConnection.setRemoteDescription(offer);
      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);
      this.socket.emit('answer', answer);
    });
  
    // Attach remote stream to video
    this.peerConnection.ontrack = (event) => {
      console.log(rightVideo.srcObject, "SRC:");
      rightVideo.srcObject = event.streams[0];
    };
  
    // Handle ICE candidates
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('ice-candidate', event.candidate);
      }
    };
  
    this.socket.on('ice-candidate', async (candidate) => {
      await this.peerConnection.addIceCandidate(candidate);
    });
  
    // Listen for playback state updates
    this.socket.on('video-state', (data) => {
      const { action, currentTime } = data;
  
      switch (action) {
        case 'play':
          // Optionally set currentTime if needed
          rightVideo.currentTime = currentTime;
          rightVideo.play();
          break;
        case 'pause':
          rightVideo.currentTime = currentTime;
          rightVideo.pause();
          break;
        case 'seek':
          rightVideo.currentTime = currentTime;
          break;
      }
    });
  }

  ngOnDestroy(): void {
    // Close peer connection
    if (this.peerConnection) {
      this.peerConnection.close();
    }

    // Disconnect socket if no longer needed
    if (this.socket) {
      this.socket.disconnect();
    }
  }
  startVideo() {
    const videoElement = this.rightVideo.nativeElement;
    videoElement.play().catch(error => {
      console.error('Playback error:', error);
    });
  }
}
