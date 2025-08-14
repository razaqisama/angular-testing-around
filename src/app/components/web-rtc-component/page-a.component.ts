import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { io } from 'socket.io-client';

// Extend the HTMLVideoElement type to include captureStream
interface HTMLVideoElementWithCaptureStream extends HTMLVideoElement {
  captureStream?(fps?: number): MediaStream;
  mozCaptureStream?(fps?: number): MediaStream;
}

@Component({
  standalone: true,
  selector: 'app-page-a',
  template: `
    <video #leftVideo id="leftVideo" width="600" controls muted>
      <source src="assets/crash.mp4" type="video/mp4" />
      Your browser does not support the video tag.
    </video>
  `,
})
export class PageAComponent implements AfterViewInit, OnDestroy {
  @ViewChild('leftVideo', { static: true }) leftVideo!: ElementRef<HTMLVideoElementWithCaptureStream>;

  private peerConnection = new RTCPeerConnection();
  private socket = io('http://192.168.1.160:3000'); // Connect to signaling server

  ngAfterViewInit(): void {
    const leftVideo = this.leftVideo.nativeElement;
  
    // Listen for video events
    leftVideo.addEventListener('play', () => {
      this.socket.emit('video-state', {
        action: 'play',
        currentTime: leftVideo.currentTime
      });
    });
  
    leftVideo.addEventListener('pause', () => {
      this.socket.emit('video-state', {
        action: 'pause',
        currentTime: leftVideo.currentTime
      });
    });
  
    leftVideo.addEventListener('seeked', () => {
      this.socket.emit('video-state', {
        action: 'seek',
        currentTime: leftVideo.currentTime
      });
    });
  
    leftVideo.addEventListener('canplay', async () => {
      const stream = leftVideo.captureStream?.() || leftVideo.mozCaptureStream?.();
  
      if (!stream) {
        console.error('Stream capture is not supported on this browser.');
        return;
      }
  
      // Add tracks to RTCPeerConnection
      stream.getTracks().forEach((track) => this.peerConnection.addTrack(track, stream));
  
      // Send offer
      const offer = await this.peerConnection.createOffer();
      await this.peerConnection.setLocalDescription(offer);
      this.socket.emit('offer', offer);
    });
  
    // Listen for 'answer' from Page B
    this.socket.on('answer', async (answer) => {
      await this.peerConnection.setRemoteDescription(answer);
    });
  
    // ICE candidate exchange
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('ice-candidate', event.candidate);
      }
    };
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
}
