import { platformBrowser } from '@angular/platform-browser';
import { AppModule } from './app/app.module';

platformBrowser()
  .bootstrapModule(AppModule)
  .catch((error: unknown) => {
    console.error('Failed to bootstrap the Angular application.', error);
  });
