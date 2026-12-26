import { Button, buttonVariants } from "@workspace/ui/components/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@workspace/ui/components/card";
import { cn } from "@workspace/ui/lib/utils";
import { Home, ArrowLeft, Mail, Lock } from "lucide-react";
import Link from "next/link";
import { BackButton } from "@workspace/shared/components/back-button";

export default function CustomUnauthorized(): React.JSX.Element {
  return (
    <main className="grow flex items-center justify-center">
      <div className="container max-w-3xl px-4 py-16">
        <Card className="border-destructive/30">
          <CardHeader className="text-center pb-2">
            <div className="flex justify-center mb-6">
              <div className="relative w-32 h-32">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="grid grid-cols-3 gap-1 rotate-12 scale-110">
                    {[...Array(9)].map((_, i) => (
                      <div
                        key={i}
                        className={`w-8 h-8 rounded-md ${
                          [0, 2, 6, 8].includes(i)
                            ? "bg-destructive/80"
                            : [1, 3, 5, 7].includes(i)
                              ? "bg-destructive/50"
                              : "bg-background border-2 border-border"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-center mb-4">
              <Lock className="h-12 w-12 text-destructive" />
            </div>
            <CardTitle className="text-2xl md:text-3xl font-bold text-destructive">
              Acceso Denegado
            </CardTitle>
            <CardDescription className="text-lg mt-2">
              No tienes permiso para acceder a esta página.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-muted-foreground">
              Inicia sesión con una cuenta autorizada.
            </p>
          </CardContent>
          <CardFooter className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              className={cn(
                buttonVariants({ variant: "outline" }),
                "w-full sm:w-auto",
              )}
              href="/"
            >
              <Home className="mr-2 h-5 w-5" />
              Ir al Inicio
            </Link>
            <BackButton variant="ghost" className="w-full sm:w-auto">
              <ArrowLeft className="mr-2 h-5 w-5" />
              Regresar
            </BackButton>
          </CardFooter>
        </Card>

        <div className="mt-8 text-center">
          <p className="text-muted-foreground mb-2">
            ¿Crees que deberías tener acceso a esta página?
          </p>
          <Button asChild variant="link">
            <Link
              href="https://www.facebook.com/cubingmexico"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Mail />
              Contacta al desarrollador
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
