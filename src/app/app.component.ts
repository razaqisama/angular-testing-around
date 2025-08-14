import {Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CanvasDemoComponent } from "./components/canvas.component";

@Component({
  standalone: true,
  selector: 'app-root',
  template: `
  <app-canvas-demo >
  `,
  imports: [
    CanvasDemoComponent
]
})
export class AppComponent implements OnInit {
  ngOnInit(): void {
    
  }
}
