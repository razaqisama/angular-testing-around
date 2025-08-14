export class Ball {
  constructor (ctx: CanvasRenderingContext2D) {
    this.ballColor = this.getRandomColor();
    this.posX = Math.floor(Math.random() * ctx.canvas.width / 2);
    this.posY = Math.floor(Math.random() * ctx.canvas.height / 2);
    this.boxSize = 18;
    this.vX = this.getRandomVelocity();
    this.vY = this.getRandomVelocity();
    this.deltaTracker = 0;
    this.shape = "ball";
    this.moveDirection = "diagonal";
    this.isRandomizedColor = true;
    this.isRandomizedShape = true;
    this.isRandomizedDirection = true;
    this.isRandomizedSpeed = true;
  }
  private readonly VELOCITIES = [0, 100, 250, 350, 2000];
  private readonly COLORS = ["#dee3e6", "#e03997", "#2b9ff7", "#21ba45", "#d32b1b", "#ffffff", "#fbd608"];
  private readonly SHAPES = ["rect", "ball"];
  private readonly MOVE_DIRECTIONS = ["horizontal", "vertical", "diagonal"];
  private ballColor: string;
  private posX: number;
  private posY: number;
  private boxSize: number;
  private vX: number;
  private vY: number;
  private deltaTracker: number;
  private shape: string;
  private moveDirection: string;

  private isRandomizedColor: boolean;
  private isRandomizedShape: boolean;
  private isRandomizedDirection: boolean;
  private isRandomizedSpeed: boolean;

  private getRandomColor() {
    return this.COLORS[Math.floor(Math.random() * this.COLORS.length)];
  }

  private getRandomVelocity() {
    return this.VELOCITIES[Math.floor(Math.random() * this.VELOCITIES.length)];
  }

  private getRandomDirection() {
    return this.MOVE_DIRECTIONS[Math.floor(Math.random() * this.MOVE_DIRECTIONS.length)]
  }

  private randomizedVelocities() {
    this.vX = this.getRandomVelocity() * [1, -1][Math.floor(Math.random() * 2)];
    this.vY = this.getRandomVelocity() * [1, -1][Math.floor(Math.random() * 2)];

    if (this.vX === 0 && this.vY === 0) {
      this.randomizedVelocities();
    }
  }

  private randomizedBallColors() {
    this.ballColor = this.getRandomColor();
  }

  private randomizedDirection() {
    this.moveDirection = this.getRandomDirection();
  }

  private randomizedShape() {
    this.shape = this.SHAPES[Math.floor(Math.random() * this.SHAPES.length)];

  }

  private moveBall(delta: number) {
    let deltaVx;
    let deltaVy;
    
    switch (this.moveDirection) {
      case "horizontal":
        deltaVx = this.vX;
        deltaVy = 0;
        break;
      case "vertical":
        deltaVx = 0;
        deltaVy = this.vY;
        break;
      default:
        deltaVx = this.vX;
        deltaVy = this.vY;
        break;
    }

    this.posX += deltaVx * (delta / 1000);
    this.posY += deltaVy * (delta / 1000);
  }

  private handleCollidingScreen(ctx: CanvasRenderingContext2D) {
    const canvasWidth = ctx.canvas.width / 2;
    const canvasHeight = ctx.canvas.height / 2;

    const rightEdge = this.posX + (this.boxSize);
    const leftEdge = this.posX - (this.boxSize);
    const topEdge = this.posY - (this.boxSize);
    const bottomEdge = this.posY + (this.boxSize);

    if (rightEdge >= canvasWidth) {
      this.posX = canvasWidth - this.boxSize;
      this.vX *= -1;
    }

    if (leftEdge <= 0) {
      this.posX = this.boxSize;
      this.vX *= -1;
    }

    if (topEdge <= 0) {
      this.posY = this.boxSize;
      this.vY *= -1;
    }
    
    if (bottomEdge >= canvasHeight) {
      this.posY = canvasHeight - this.boxSize;
      this.vY *= -1;
    }
  }

  public update(delta: number, ctx: CanvasRenderingContext2D) {
    this.deltaTracker++;

    this.handleCollidingScreen(ctx);
    this.moveBall(delta);

    if (this.deltaTracker > 200) {
      if (this.isRandomizedColor) {
        this.randomizedBallColors();
      }
      if (this.isRandomizedSpeed) {
        this.randomizedVelocities();
      }
      if(this.isRandomizedDirection) {
        this.randomizedDirection();
      }
      if (this.isRandomizedShape) {
        this.randomizedShape();
      }
      this.deltaTracker = 0;
    }
  }

  public draw(ctx: CanvasRenderingContext2D) {
    switch (this.shape) {
      case "ball": 
        ctx.fillStyle = this.ballColor;
        ctx.beginPath();
        ctx.arc(this.posX, this.posY, this.boxSize, 0, 2*Math.PI);
        ctx.fill();
        ctx.closePath();
        break;
      case "rect":
        ctx.fillStyle = this.ballColor;
        ctx.beginPath();
        ctx.rect(this.posX, this.posY, this.boxSize, this.boxSize);
        ctx.fill();
        ctx.closePath();
        break;
      default: 
        ctx.fillStyle = this.ballColor;
        ctx.beginPath();
        ctx.rect(this.posX, this.posY, this.boxSize, this.boxSize);
        ctx.fill();
        ctx.closePath();
        break;
    }
  }
  
  public changeDirection(direction: string) {
    this.isRandomizedDirection = false;
    switch(direction) {
      case "horizontal":
        this.moveDirection = "horizontal";
        break;
      case "vertical":
        this.moveDirection = "vertical";
        break;
      case "diagonal":
        this.moveDirection = "diagonal";
        break;
      default:
        this.isRandomizedDirection = true;
        break;
    }
  }

  public changeShape(shape: string) {
    this.isRandomizedShape = false;
    switch(shape) {
      case "rect":
        this.shape = "rect";
        break;
      case "ball":
        this.shape = "ball";
        break;
      default:
        this.isRandomizedShape = true;
        break;
    }
  }

  public changeColor(color: string) {
    this.isRandomizedColor = false;
    switch(color) {
      case "#dee3e6":
        this.ballColor = "#dee3e6";
        break;
      case "#e03997":
        this.ballColor = "#e03997";
        break;
      case "#2b9ff7":
        this.ballColor = "#2b9ff7";
        break;
      case "#21ba45":
        this.ballColor = "#21ba45";
        break;
      case "#d32b1b":
        this.ballColor = "#d32b1b";
        break;
      case "#ffffff":
        this.ballColor = "#ffffff";
        break;
      case "#fbd608":
        this.ballColor = "#fbd608";
        break;
      default: 
        this.isRandomizedColor = true;
        break;
    }
  }

  public changeSpeed(speed: string) {
    const directionX = this.vX ? this.vX / this.vX : 1;
    const directionY = this.vY ? this.vY / this.vY : 1;

    this.isRandomizedSpeed = false;
    switch(speed) {
      case "0%":
        this.vX = directionX * this.VELOCITIES[0]; 
        this.vY = directionY * this.VELOCITIES[0];
        break;
      case "25%":
        this.vX = directionX * this.VELOCITIES[1]; 
        this.vY = directionY * this.VELOCITIES[1];
        break;
      case "50%":
        this.vX = directionX * this.VELOCITIES[2]; 
        this.vY = directionY * this.VELOCITIES[2];
        break;
      case "75%":
        this.vX = directionX * this.VELOCITIES[3]; 
        this.vY = directionY * this.VELOCITIES[3];
        break;
      case "100%":
        this.vX = directionX * this.VELOCITIES[4]; 
        this.vY = directionY * this.VELOCITIES[4];
        break;
      default:
        this.isRandomizedSpeed = true;
        break;
    }
  }
}