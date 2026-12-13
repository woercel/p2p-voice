import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { installLogCapture } from './app/core/diagnostics/log';

installLogCapture();
bootstrapApplication(App, appConfig).catch((error) => console.error(error));
