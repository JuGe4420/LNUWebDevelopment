import { Component } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-contact',
  standalone: false,
  templateUrl: './contact.component.html',
})
export class ContactComponent {
  constructor(private snackBar: MatSnackBar) {}

 
  showMailNotice(): void {
    this.snackBar.open('Opening your email app...', 'Close', {
      duration: 4000,
    });
  }
}
