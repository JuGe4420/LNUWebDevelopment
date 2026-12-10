import { Component, HostListener, OnInit, TemplateRef, ViewChild, signal } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-header',
  standalone: false,
  templateUrl: './header.component.html',
})
export class HeaderComponent implements OnInit {
  @ViewChild('loginDialogTemplate') private loginDialogTemplate?: TemplateRef<unknown>;
  private loginDialogRef?: MatDialogRef<unknown>;

  isFloating = false;
  isHidden = false;
  // These signals drive the dialog mode, loading state, and error messages in the template.
  readonly authMode = signal<'sign-in' | 'register'>('sign-in');
  readonly authError = signal('');
  readonly isSubmitting = signal(false);
  readonly authForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  // Registration requires at least 8 characters, 2 uppercase letters, a number, and a special character.
  private readonly registrationPasswordPattern =
    /^(?=(?:.*[A-Z]){2})(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
  private previousScrollY = 0;

  constructor(
    readonly authService: AuthService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
  ) {}

  ngOnInit(): void {
    // Restores the saved Firebase session so the correct Login/Logout button is shown.
    void this.authService.initialize().catch((error: unknown) => {
      console.error('Failed to restore Firebase authentication state.', error);
    });
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    // Hides the header while scrolling down and reveals it when scrolling back up.
    const currentScrollY = window.scrollY;
    this.isFloating = currentScrollY > 82;
    this.isHidden = this.isFloating && currentScrollY > this.previousScrollY;
    this.previousScrollY = currentScrollY;
  }

  openLoginDialog(): void {
    if (!this.loginDialogTemplate) {
      console.error('Login dialog is not available.');
      return;
    }

    // Removes the mobile menu hash before opening the sign-in dialog.
    if (window.location.hash === '#menu') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    this.setAuthMode('sign-in');
    this.authForm.reset();
    this.loginDialogRef = this.dialog.open(this.loginDialogTemplate, {
      panelClass: 'login-dialog',
      backdropClass: 'login-dialog-backdrop',
      width: 'min(480px, calc(100vw - 32px))',
      maxHeight: 'calc(100dvh - 32px)',
      autoFocus: 'first-tabbable',
    });
  }

  closeLoginDialog(): void {
    this.loginDialogRef?.close();
    this.loginDialogRef = undefined;
  }

  setAuthMode(mode: 'sign-in' | 'register'): void {
    this.authMode.set(mode);
    this.authError.set('');

    // The stricter password rules apply only when creating an account.
    const passwordControl = this.authForm.controls.password;
    passwordControl.setValidators(
      mode === 'register'
        ? [
            Validators.required,
            Validators.minLength(8),
            Validators.pattern(this.registrationPasswordPattern),
          ]
        : [Validators.required],
    );
    passwordControl.updateValueAndValidity();
  }

  async submitAuth(): Promise<void> {
    this.authError.set('');

    // Marks invalid fields so Angular displays the relevant validation errors.
    if (this.authForm.invalid) {
      this.authForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    try {
      const { email, password } = this.authForm.getRawValue();
      if (this.authMode() === 'register') {
        await this.authService.register(email, password);
      } else {
        await this.authService.signIn(email, password);
      }

      this.authForm.reset();
      this.closeLoginDialog();
    } catch (error: unknown) {
      console.error('Firebase authentication failed.', error);
      this.authError.set(this.getAuthErrorMessage(error));
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async signOut(): Promise<void> {
    this.isSubmitting.set(true);

    try {
      await this.authService.signOut();
    } catch (error: unknown) {
      console.error('Firebase sign-out failed.', error);
      this.snackBar.open('Could not sign out. Please try again.', 'Close', {
        duration: 4000,
      });
    } finally {
      this.isSubmitting.set(false);
    }
  }

  private getAuthErrorMessage(error: unknown): string {
    // Maps Firebase error codes to user-friendly messages for the sign-in dialog.
    const code =
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'string'
        ? error.code
        : undefined;

    switch (code) {
      case 'auth/email-already-in-use':
        return 'An account already exists for this email address.';
      case 'auth/invalid-email':
        return 'Enter a valid email address.';
      case 'auth/invalid-credential':
        return 'The email or password is incorrect.';
      case 'auth/weak-password':
        return 'The password does not meet the requirements.';
      case 'auth/operation-not-allowed':
        return 'Email and password sign-in is not enabled in Firebase.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait and try again.';
      case 'auth/network-request-failed':
        return 'A network error occurred. Check your connection and try again.';
      default:
        return 'Authentication failed. Please try again.';
    }
  }
}
