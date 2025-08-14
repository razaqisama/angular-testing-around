import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class CanvasService {
  public isTaskStarted = signal(true);

  public startTask() {
    this.isTaskStarted.set(true);
  }

  public stopTask() {
    this.isTaskStarted.set(false);
  }
}
