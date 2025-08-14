import { Routes } from '@angular/router';
import { PageAComponent } from './components/web-rtc-component/page-a.component';
import { PageBComponent } from './components/web-rtc-component/page-b.component';

export const routes: Routes = [
  { path: '', component: PageAComponent },  // Default route
  { path: 'page-b', component: PageBComponent },
  { path: '**', redirectTo: '', pathMatch: 'full' }, // Wildcard route for a 404 page
];