import { NgModule, provideBrowserGlobalErrorListeners } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';

import { AppRoutingModule } from './app-routing-module';
import { App } from './app';
import { Header } from './header/header';
import { Footer } from './footer/footer';
import { Home } from './home/home';
import { Projects } from './projects/projects';
import { Team } from './team/team';
import { Contact } from './contact/contact';

@NgModule({
  declarations: [App, Header, Footer, Home, Projects, Team, Contact],
  imports: [BrowserModule, AppRoutingModule],
  providers: [provideBrowserGlobalErrorListeners()],
  bootstrap: [App],
})
export class AppModule {}
