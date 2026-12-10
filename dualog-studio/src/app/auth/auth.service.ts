import { Injectable, signal } from '@angular/core';
import type { User } from 'firebase/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly currentUser = signal<User | null>(null);
  readonly isReady = signal(false);
  readonly stateError = signal('');

  private initialization?: Promise<void>;

  initialize(): Promise<void> {
    if (!this.initialization) {
      this.initialization = this.observeAuthState();
    }

    return this.initialization;
  }

  async register(email: string, password: string): Promise<void> {
    const [{ auth }, { createUserWithEmailAndPassword }] = await Promise.all([
      import('../firebase'),
      import('firebase/auth'),
    ]);
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    this.currentUser.set(credential.user);
  }

  async signIn(email: string, password: string): Promise<void> {
    const [{ auth }, { signInWithEmailAndPassword }] = await Promise.all([
      import('../firebase'),
      import('firebase/auth'),
    ]);
    const credential = await signInWithEmailAndPassword(auth, email, password);
    this.currentUser.set(credential.user);
  }

  async signOut(): Promise<void> {
    const [{ auth }, { signOut }] = await Promise.all([
      import('../firebase'),
      import('firebase/auth'),
    ]);
    await signOut(auth);
    this.currentUser.set(null);
  }

  private async observeAuthState(): Promise<void> {
    try {
      const [{ auth }, { onAuthStateChanged }] = await Promise.all([
        import('../firebase'),
        import('firebase/auth'),
      ]);

      await new Promise<void>((resolve, reject) => {
        let isFirstEvent = true;

        onAuthStateChanged(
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
}
