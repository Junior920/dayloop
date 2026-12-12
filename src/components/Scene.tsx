import {
  Bell,
  Wifi,
  BatteryFull,
  Signal,
  MapPin,
  ArrowUpRight,
} from "lucide-react";
export default function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="phone">
        <div className="screen">
          <div className="status">
            9:41 <span />
            <Signal />
            <Wifi />
            <BatteryFull />
          </div>
          <div className="shopname">Sunday Barbers</div>
          <div className="location">
            <MapPin /> Osu, Accra
          </div>
          <div className="spacer" />
          <div className="row">
            <b>4 people ahead</b>
            <span>40 min</span>
          </div>
          <div className="bar" />
          <div className="row">
            Now serving <b>#21</b>
          </div>
          <div className="track">
            Track my queue <ArrowUpRight />
          </div>
        </div>
        <div className="pass">
          <span>YOUR TICKET</span>
          <strong>#25</strong>
          <i />
        </div>
      </div>
      <div className="notice">
        <span>
          <Bell size="55%" />
        </span>
        <div>
          <b>You’re next!</b>
          <br />
          Time to head to Sunday Barbers.
        </div>
      </div>
    </div>
  );
}
