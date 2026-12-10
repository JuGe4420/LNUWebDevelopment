import { Component } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-contact',
  standalone: false,
  templateUrl: './contact.component.html',
})
export class ContactComponent {
  constructor(private snackBar: MatSnackBar) {}

  // Notifies the visitor that the mailto form is opening their email app.
  showMailNotice(): void {
    this.snackBar.open('Opening your email app...', 'Close', {
      duration: 4000,
    });
  }
}
