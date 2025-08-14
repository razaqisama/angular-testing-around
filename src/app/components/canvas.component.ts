import { Component, ElementRef, ViewChild, OnInit, OnDestroy, inject } from '@angular/core';
import { Ball } from '../core/gamethings/ball';
import { SignalingService } from '../services/signaling.service';
import { CanvasService } from '../services/canvas.service';
import { AIVoiceComponent } from "./ai-voice.component";

@Component({
  selector: 'app-canvas-demo',
  template: `
  <div class="game-wrapper">
    <div class="game-container">
      <canvas class="canvas" #myCanvas></canvas>
      <div class="button-wrapper">
        <div class="button-container">
          <span style="text-align:center;">Direction</span>
          <button (click)='changeDirection("horizontal")'>Horizontal</button>
          <button (click)='changeDirection("vertical")'>Vertical</button>
          <button (click)='changeDirection("diagonal")'>Diagonal</button>
          <button (click)='changeDirection("randomize")'>Randomize</button>
        </div>
        <div class="button-container">
          <span style="text-align:center;">Color</span>
          <button (click)='changeColor("#dee3e6")' style="background:#dee3e6;">#dee3e6</button>
          <button (click)='changeColor("#e03997")' style="background:#e03997;">#e03997</button>
          <button (click)='changeColor("#2b9ff7")' style="background:#2b9ff7;">#2b9ff7</button>
          <button (click)='changeColor("#21ba45")' style="background:#21ba45;">#21ba45</button>
          <button (click)='changeColor("#d32b1b")' style="background:#d32b1b;">#d32b1b</button>
          <button (click)='changeColor("#ffffff")' style="background:#ffffff;">#ffffff</button>
          <button (click)='changeColor("#fbd608")' style="background:#fbd608;">#fbd608</button>
          <button (click)='changeColor("randomize")'>Randomize</button>
        </div>
        <div class="button-container">
          <span style="text-align:center;">Shape</span>
          <button (click)='changeShape("rect")'>Rect</button>
          <button (click)='changeShape("ball")'>Ball</button>
          <button (click)='changeShape("randomize")'>Randomize</button>
        </div>
        <div class="button-container">
          <span style="text-align:center;">Speed</span>
          <button (click)='changeSpeed("0%")'>0%</button>
          <button (click)='changeSpeed("25%")'>25%</button>
          <button (click)='changeSpeed("50%")'>50%</button>
          <button (click)='changeSpeed("75%")'>75%</button>
          <button (click)='changeSpeed("100%")'>100%</button>
          <button (click)='changeSpeed("randomize")'>Randomize</button>
        </div>
        <!-- <button (click)="createOffer()">Start Streaming</button> -->
         <app-ai-voice></app-ai-voice>
      </div>
    </div>
  </div>
  `,
  styles: `
    .canvas {
      width: 720px;
    }
    .game-wrapper {
      display: flex;
      flex-direction: row;
      gap: 32px;
    }
    .game-container {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .button-wrapper {
      display: flex;
      flex-direction: row;
      gap: 8px;
    }
    .button-container {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    canvas {
      background: black;
      width: 100%;
      height: 100%;
    }
  `,
  standalone: true,
  imports: [AIVoiceComponent],
})
export class CanvasDemoComponent implements OnInit, OnDestroy {
  @ViewChild('myCanvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('remoteVideo', { static: true }) remoteVideo!: ElementRef<HTMLVideoElement>;

  constructor(private signalingService: SignalingService) {}

  private canvasService = inject(CanvasService);

  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private animationFrameId!: number;

  private peerConnection!: RTCPeerConnection;

  private lastTimestamp = 0;
  private ball!: Ball;
  
  ngOnInit(): void {
    this.startCanvasAnimation();
  }

  ngOnDestroy(): void {
    // Clean up the animation frame on component destruction
    cancelAnimationFrame(this.animationFrameId);
  }
  
  startCanvasAnimation() {
    this.canvas = this.canvasRef.nativeElement;
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.resizeCanvas();

    this.ball = new Ball(this.ctx);
    this.startGameLoop();
  }

  async createOffer(): Promise<void> {
    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);
    this.signalingService.sendMessage({ type: 'offer', sdp: offer.sdp });
  }

  private startGameLoop(): void {
    const loop = (timestamp: number) => {
      const delta = timestamp - this.lastTimestamp;
      this.lastTimestamp = timestamp;

      if (this.canvasService.isTaskStarted()) {
        this.update(delta); // Update game state
      }
      this.resizeCanvas();
      this.draw();        // Render the frame
      // Request the next frame
      this.animationFrameId = requestAnimationFrame(loop);
    };

    this.animationFrameId = requestAnimationFrame(loop);
  }

  private update(delta: number): void {
    this.ball.update(delta, this.ctx);
  }

  private draw(): void {
    this.ball.draw(this.ctx);
  }

  private resizeCanvas(): void {
    const { width, height } = this.canvas.getBoundingClientRect();
    
    const screenWidth = width;
    const screenHeight = height;
  
    if (this.canvas.width !== screenWidth || this.canvas.height !== screenHeight) {
      const { devicePixelRatio:ratio=1 } = window
      this.canvas.width = screenWidth * ratio
      this.canvas.height = screenHeight * ratio
      this.ctx.scale(ratio, ratio);
    }
  }

  public changeDirection(direction: string) {
    this.ball.changeDirection(direction);
  }

  public changeShape(shape: string) {
    this.ball.changeShape(shape);
  }

  public changeColor(color: string) {
    this.ball.changeColor(color);
  }

  public changeSpeed(speed: string) {
    this.ball.changeSpeed(speed);
  }
}
