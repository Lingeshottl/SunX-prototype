import { HashRouter, Route, Routes } from 'react-router'
import { MotionConfig } from 'motion/react'
import { PhoneFrame } from './app/PhoneFrame'
import { DevFab } from './app/DevFab'
import { PageJump } from './app/PageJump'
import { ToastProvider } from './components/Overlay'
import { SessionProvider } from './app/session'
import { Splash } from './screens/onboarding/Splash'
import { SignIn } from './screens/onboarding/SignIn'
import { Verify } from './screens/onboarding/Verify'
import { Register } from './screens/onboarding/Register'
import { Home } from './screens/home/Home'
import { HomeHouse } from './screens/home/HomeHouse'
import { Energy } from './screens/energy/Energy'
import { Devices } from './screens/devices/Devices'
import { DeviceDetail } from './screens/devices/DeviceDetail'
import { DeviceInfo } from './screens/devices/DeviceInfo'
import { DeviceNames } from './screens/devices/DeviceNames'
import { PlantSettings } from './screens/devices/PlantSettings'
import { PlantInfo } from './screens/devices/PlantInfo'
import { TariffPage } from './screens/devices/TariffPage'
import { PowerCutHistory } from './screens/devices/BatteryBody'
import { Kit } from './screens/kit/Kit'
import { Dashboard } from './screens/si/Dashboard'
import { LumiOrb } from './screens/lumi/LumiOrb'
import { Assistant } from './screens/ai/Assistant'
import { Models } from './screens/ai/Models'
import { History as AiHistory } from './screens/ai/History'
import { Profile } from './screens/profile/Profile'
import { Family } from './screens/family/Family'
import { FamilyInvite } from './screens/family/FamilyInvite'
import { Account } from './screens/account/Account'
import { ContactUpdate } from './screens/account/ContactUpdate'
import { DeleteAccount } from './screens/account/DeleteAccount'
import { SignedInDevices } from './screens/account/SignedInDevices'
import { RestoreAccount } from './screens/account/RestoreAccount'
import { AcceptInvite } from './screens/family/AcceptInvite'
import { Invited } from './screens/family/Invitations'
// hidden: import { Consent } from './screens/account/Consent'
// hidden: import { PlantFiles } from './screens/devices/PlantFiles'
import { SiProfile } from './screens/si/Profile'
import { SiMenu } from './screens/si/Menu'
import { SiApprove, SiCustomer, SiCustomerAccount } from './screens/si/Customer'
import { SiRequests } from './screens/si/Requests'
import { SiLayout } from './screens/si/Layout'
import { Notifications } from './screens/notifications/Notifications'
import { NotificationSettings } from './screens/notifications/NotificationSettings'
import { About, Blogs, Feedback, Policy } from './screens/about/About'
import { Report } from './screens/report/Report'
import { Faq, FaqAnswer } from './screens/faq/Faq'
import { ServiceHistory } from './screens/service/ServiceHistory'
import { ReportIssue } from './screens/service/ReportIssue'
import { Scan } from './screens/addplant/Scan'
import { PlantDetails } from './screens/addplant/PlantDetails'
import { PlantAddress, PlantMap } from './screens/addplant/Location'
import { InverterForm } from './screens/addplant/InverterForm'
import { Battery } from './screens/addplant/Battery'
import { Solar } from './screens/addplant/Solar'
import { WifiList, WifiOther, WifiPassword, WifiScan } from './screens/addplant/Wifi'

export function App() {
  return (
    // reducedMotion="user": motion drops transform animations (keeps opacity) when the OS asks for less motion.
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <SessionProvider>
          <PhoneFrame>
            <ToastProvider>
              <Routes>
                <Route path="/" element={<Splash />} />
                <Route path="/sign-in" element={<SignIn />} />
                <Route path="/verify" element={<Verify mode="signin" />} />
                <Route path="/register" element={<Register />} />
                <Route path="/verify-email" element={<Verify mode="email" />} />
                <Route path="/home" element={<Home />} />
                <Route path="/home-house" element={<HomeHouse />} />
                <Route path="/energy" element={<Energy />} />
                <Route path="/devices" element={<Devices />} />
                <Route path="/devices/settings" element={<PlantSettings />} />
                <Route path="/devices/general" element={<PlantInfo />} />
                <Route path="/devices/rename" element={<DeviceNames />} />
                <Route path="/devices/tariff" element={<TariffPage />} />
                {/* hidden: <Route path="/devices/files" element={<PlantFiles />} /> */}
                <Route path="/devices/:kind" element={<DeviceDetail />} />
                <Route path="/devices/:kind/info" element={<DeviceInfo />} />
                <Route path="/devices/battery/power-cuts" element={<PowerCutHistory />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/family" element={<Family />} />
                <Route path="/family/invite" element={<FamilyInvite />} />
                <Route path="/invite" element={<AcceptInvite />} />
                <Route path="/invited" element={<Invited />} />
                <Route path="/account" element={<Account />} />
                <Route path="/account/mobile" element={<ContactUpdate key="phone" kind="phone" />} />
                <Route path="/account/email" element={<ContactUpdate key="email" kind="email" />} />
                <Route path="/account/verify" element={<Verify mode="update" />} />
                <Route path="/account/delete" element={<DeleteAccount />} />
                <Route path="/account/devices" element={<SignedInDevices />} />
                <Route path="/account/restore" element={<RestoreAccount />} />
                {/* hidden: <Route path="/account/privacy" element={<Consent />} /> */}
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/notifications/settings" element={<NotificationSettings />} />
                <Route path="/about" element={<About />} />
                <Route path="/about/blogs" element={<Blogs />} />
                <Route path="/about/feedback" element={<Feedback />} />
                <Route path="/about/:policy" element={<Policy />} />
                <Route path="/report" element={<Report />} />
                <Route path="/faq" element={<Faq />} />
                <Route path="/service-history" element={<ServiceHistory />} />
                <Route path="/report-issue" element={<ReportIssue />} />
                <Route path="/faq/:id" element={<FaqAnswer />} />
                <Route path="/add/plant" element={<PlantDetails />} />
                <Route path="/add/plant/map" element={<PlantMap />} />
                <Route path="/add/plant/address" element={<PlantAddress />} />
                <Route path="/add/battery" element={<Battery />} />
                <Route path="/add/solar" element={<Solar />} />
                <Route path="/add/inverter-details" element={<InverterForm />} />
                <Route path="/add/wifi" element={<WifiList />} />
                <Route path="/add/wifi/password" element={<WifiPassword />} />
                <Route path="/add/wifi/other" element={<WifiOther />} />
                <Route path="/add/wifi/scan" element={<WifiScan />} />
                <Route path="/add/:device" element={<Scan />} />
                <Route path="/si/dashboard" element={<Dashboard />} />
                <Route path="/si/profile" element={<SiProfile />} />
                <Route path="/si/menu" element={<SiMenu />} />
                <Route path="/si/customer" element={<SiCustomer />} />
                <Route path="/si/customer/account" element={<SiCustomerAccount />} />
                <Route path="/si/approve" element={<SiApprove />} />
                <Route path="/si/requests" element={<SiRequests />} />
                <Route path="/si/layout" element={<SiLayout />} />
                <Route path="/kit" element={<Kit />} />
                <Route path="/lumi" element={<LumiOrb />} />
                <Route path="/ai" element={<Assistant />} />
                <Route path="/ai/models" element={<Models />} />
                <Route path="/ai/history" element={<AiHistory />} />
              </Routes>
            </ToastProvider>
          </PhoneFrame>
          <DevFab />
          <PageJump />
        </SessionProvider>
      </HashRouter>
    </MotionConfig>
  )
}
