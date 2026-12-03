import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { initializeMicrofrontends, showOrchestrationError } from './app/microfrontends';

async function main(): Promise<void> {
  await initializeMicrofrontends();
  await bootstrapApplication(App, appConfig);
}

main().catch(showOrchestrationError);
