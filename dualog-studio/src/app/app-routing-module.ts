import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Home } from './home/home';
import { Projects } from './projects/projects';
import { Team } from './team/team';
import { Contact } from './contact/contact';

const routes: Routes = [
  { path: '', component: Home },
  { path: 'projects', component: Projects },
  { path: 'team', component: Team },
  { path: 'contact', component: Contact }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }