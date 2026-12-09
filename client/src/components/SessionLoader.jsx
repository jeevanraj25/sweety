'use client';

import { Droplet, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export function SessionLoader({ message = 'Checking session...' }) {
  return (
    <main className="flex min-h-screen w-full items-center justify-center px-4">
      <Card className="w-full max-w-xs">
        <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Droplet className="h-5 w-5" />
          </div>
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span>{message}</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Sweety Blood Glucose Tracker
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
