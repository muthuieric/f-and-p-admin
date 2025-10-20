import { PlusCircle, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Mock data for the delivery routes based on the project blueprint
const mockRoutes = [
  {
    id: 1,
    name: "Jogoo Road",
    description: "All through to Ruai",
  },
  {
    id: 2,
    name: "Mombasa Road",
    description: "All through to Kitengela",
  },
  {
    id: 3,
    name: "CBD & Eastlands",
    description: "CBD, Eastleigh, Dandora, and part of Jamhuri",
  },
  {
    id: 4,
    name: "Ngong Road",
    description: "Kilimani, Caren all through to Kiserian",
  },
  {
    id: 5,
    name: "Westlands",
    description: "Westlands Road all through to Kikuyu",
  },
];


export default function RoutesPage() {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Manage Routes</h2>
          <p className="text-gray-500">View and configure your delivery routes.</p>
        </div>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Add Route
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Core Delivery Routes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {mockRoutes.map((route) => (
              <div key={route.id} className="flex items-start p-3 bg-gray-50 rounded-lg">
                <MapPin className="h-5 w-5 text-gray-500 mt-1 mr-4 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-gray-800">{route.name}</p>
                  <p className="text-sm text-gray-600">{route.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// "use client";

// import { useState, useEffect } from "react";
// import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
// import { Loader2 } from "lucide-react";

// const API_URL = "http://localhost:4000/api";

// type Route = {
//   id: string;
//   name: string;
//   description: string;
// };

// export default function RoutesPage() {
//   const [routes, setRoutes] = useState<Route[]>([]);
//   const [isLoading, setIsLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);

//   useEffect(() => {
//     const fetchRoutes = async () => {
//       setIsLoading(true);
//       setError(null);
//       try {
//         const response = await fetch(`${API_URL}/routes`);
//         if (!response.ok) {
//           throw new Error("Failed to fetch routes.");
//         }
//         const data = await response.json();
//         setRoutes(data);
//       } catch (err: any) {
//         setError(err.message);
//       } finally {
//         setIsLoading(false);
//       }
//     };

//     fetchRoutes();
//   }, []);

//   return (
//     <div className="space-y-8">
//       <div className="flex items-center justify-between">
//         <div>
//           <h2 className="text-3xl font-bold tracking-tight">Delivery Routes</h2>
//           <p className="text-gray-500">
//             A list of all predefined delivery zones.
//           </p>
//         </div>
//       </div>
      
//       {isLoading ? (
//         <div className="flex justify-center items-center py-8">
//           <Loader2 className="h-8 w-8 animate-spin" />
//         </div>
//       ) : error ? (
//         <div className="text-red-600 text-center py-8">{error}</div>
//       ) : (
//         <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
//           {routes.map((route) => (
//             <Card key={route.id}>
//               <CardHeader>
//                 <CardTitle>{route.name}</CardTitle>
//                 <CardDescription>{route.description}</CardDescription>
//               </CardHeader>
//             </Card>
//           ))}
//            {routes.length === 0 && (
//             <div className="col-span-full text-center py-8 text-gray-500">
//               No routes found in the database.
//             </div>
//           )}
//         </div>
//       )}
//     </div>
//   );
// }

