import { AfterViewInit, Component, ElementRef, ViewChild } from '@angular/core';

interface HTMLVideoElementWithCaptureStream extends HTMLVideoElement {
  captureStream?(fps?: number): MediaStream;
  mozCaptureStream?(fps?: number): MediaStream;
}


@Component({
  standalone: true,
  selector: 'app-web-rtc',
  templateUrl: './web-rtc.component.html',
})
export class WebRTCComponent implements AfterViewInit {
  @ViewChild('leftVideo', { static: true }) leftVideo!: ElementRef<HTMLVideoElementWithCaptureStream>;
  @ViewChild('rightVideo', { static: true }) rightVideo!: ElementRef<HTMLVideoElementWithCaptureStream>;

  ngAfterViewInit(): void {
    const leftVideo = this.leftVideo.nativeElement;
    const rightVideo = this.rightVideo.nativeElement;

    leftVideo.addEventListener('canplay', () => {
      let stream: MediaStream | null = null;
      const fps = 0;

      if (leftVideo.captureStream) {
        stream = leftVideo.captureStream(fps);
      } else if ((leftVideo as any).mozCaptureStream) {
        stream = (leftVideo as any).mozCaptureStream(fps);
      } else {
        console.error('Stream capture is not supported');
      }

      if (stream) {
        rightVideo.srcObject = stream;
      }
    });
  }
}
