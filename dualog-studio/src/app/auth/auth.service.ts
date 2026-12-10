import { Injectable, signal } from '@angular/core';
import type { User } from 'firebase/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly currentUser = signal<User | null>(null);
  readonly isReady = signal(false);
  readonly stateError = signal('');

  private initialization?: Promise<void>;

  // Creates the auth listener only once and shares its result with all components.
  initialize(): Promise<void> {
    if (!this.initialization) {
      this.initialization = this.observeAuthState();
    }

    return this.initialization;
  }

  async register(email: string, password: string): Promise<void> {
    const { auth, authModule } = await this.loadAuthDependencies();
    const credential = await authModule.createUserWithEmailAndPassword(auth, email, password);
    this.currentUser.set(credential.user);
  }

  async signIn(email: string, password: string): Promise<void> {
    const { auth, authModule } = await this.loadAuthDependencies();
    const credential = await authModule.signInWithEmailAndPassword(auth, email, password);
    this.currentUser.set(credential.user);
  }

  async signOut(): Promise<void> {
    const { auth, authModule } = await this.loadAuthDependencies();
    await authModule.signOut(auth);
    this.currentUser.set(null);
  }

  private async observeAuthState(): Promise<void> {
    try {
      const { auth, authModule } = await this.loadAuthDependencies();

      // Waits for the initial Firebase status, then applies subsequent changes as well.
      await new Promise<void>((resolve, reject) => {
        let isFirstEvent = true;

        authModule.onAuthStateChanged(
          auth,
          (user) => {
            this.currentUser.set(user);
            this.isReady.set(true);

            if (isFirstEvent) {
              isFirstEvent = false;
              resolve();
            }
          },
          (error: unknown) => {
            this.isReady.set(true);
            this.stateError.set('Could not check the sign-in status.');

            if (isFirstEvent) {
              isFirstEvent = false;
              reject(error);
            }
          },
        );
      });
    } catch (error) {
      this.isReady.set(true);
      this.stateError.set('Could not check the sign-in status. Please reload and try again.');
      throw error;
    }
  }

  private async loadAuthDependencies() {
    // Loads Firebase Auth on demand so it is excluded from the initial app bundle.
    const [{ auth }, authModule] = await Promise.all([
      import('../firebase'),
      import('firebase/auth'),
    ]);

    return { auth, authModule };
  }
}
