import { Link, useLocation } from "wouter";
import { Car, User, Settings } from "lucide-react";

interface BottomNavProps {
  userRole: string;
}

export default function BottomNav({ userRole }: BottomNavProps) {
  const [location] = useLocation();

  const navItems = [
    {
      href: "/passenger",
      icon: User,
      label: "Passenger",
      show: true,
    },
    {
      href: "/driver",
      icon: Car,
      label: "Driver",
      show: userRole === "driver" || userRole === "admin",
    },
    {
      href: "/admin",
      icon: Settings,
      label: "Admin",
      show: userRole === "admin",
    },
  ].filter(item => item.show);

  return (
    <div className="fixed bottom-0 left-1/2 transform -translate-x-1/2 w-full max-w-md bg-white border-t border-border z-50">
      <div className="flex justify-around py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.href || (item.href === "/passenger" && location === "/");
          
          return (
            <Link 
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center py-2 px-4 ${
                isActive ? "text-primary" : "text-muted-foreground hover:text-primary"
              }`}
              data-testid={`nav-${item.label.toLowerCase()}`}
            >
              <Icon className="text-xl mb-1" size={20} />
              <span className="text-xs">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
