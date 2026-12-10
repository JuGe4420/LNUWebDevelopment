import { Component, ElementRef, HostListener, OnInit, ViewChild, signal } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-header',
  standalone: false,
  templateUrl: './header.component.html',
})
export class HeaderComponent implements OnInit {
  @ViewChild('loginDialog') private loginDialog?: ElementRef<HTMLDialogElement>;

  isFloating = false;
  isHidden = false;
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

  private readonly registrationPasswordPattern =
    /^(?=(?:.*[A-Z]){2})(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
  private previousScrollY = 0;

  constructor(
    readonly authService: AuthService,
    private snackBar: MatSnackBar,
  ) {}

  ngOnInit(): void {
    void this.authService.initialize().catch((error: unknown) => {
      console.error('Failed to restore Firebase authentication state.', error);
    });
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    const currentScrollY = window.scrollY;
    this.isFloating = currentScrollY > 82;
    this.isHidden = this.isFloating && currentScrollY > this.previousScrollY;
    this.previousScrollY = currentScrollY;
  }

  openLoginDialog(): void {
    const dialog = this.loginDialog?.nativeElement;
    if (!dialog) {
      console.error('Login dialog is not available.');
      return;
    }

    if (window.location.hash === '#menu') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    this.setAuthMode('sign-in');
    this.authForm.reset();
    dialog.showModal();
  }

  closeLoginDialog(): void {
    this.loginDialog?.nativeElement.close();
  }

  closeLoginDialogFromBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeLoginDialog();
    }
  }

  closeLoginDialogOnCancel(event: Event): void {
    event.preventDefault();
    this.closeLoginDialog();
  }

  setAuthMode(mode: 'sign-in' | 'register'): void {
    this.authMode.set(mode);
    this.authError.set('');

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
    const code = this.getFirebaseErrorCode(error);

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

  private getFirebaseErrorCode(error: unknown): string | undefined {
    if (typeof error === 'object' && error !== null && 'code' in error) {
      const { code } = error;
      return typeof code === 'string' ? code : undefined;
    }

    return undefined;
  }
}
