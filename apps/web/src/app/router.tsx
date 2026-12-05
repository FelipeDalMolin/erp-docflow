import { createBrowserRouter } from "react-router-dom";

import { V48App } from "../features/v48/V48App";

export const routes = [
  {
    path: "*",
    element: <V48App />,
  },
];

export const router = createBrowserRouter(routes);
